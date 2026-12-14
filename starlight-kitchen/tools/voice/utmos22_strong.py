"""UTMOS22 "strong learner" speech-naturalness (MOS) predictor, inference only.

Used by eval_voice.py as a no-reference quality score. The network definition below is
taken, lightly trimmed, from SpeechMOS v1.2.0 (https://github.com/tarepan/SpeechMOS,
MIT licence, Copyright (c) 2023 tarepan), which re-implements the official
sarulab-speech/UTMOS22 strong learner (MIT, Copyright 2022 Saruwatari & Koyama laboratory,
The University of Tokyo) with a wav2vec 2.0 encoder cloned from fairseq (MIT, Copyright
Facebook, Inc. and its affiliates). It is kept as a local file so that nothing is imported
from a downloaded directory; only the weight file is downloaded, and it is read with
torch.load(weights_only=True).

Weights: https://github.com/tarepan/SpeechMOS/releases/download/v1.0.0/utmos22_strong_step7459_v1.pt
"""

import math
from typing import List, Optional, Tuple

import torch
import torch.nn.functional as F
from torch import Tensor, nn


class UTMOS22Strong(nn.Module):
    """Saeki et al. 2022, "UTMOS strong learner" (without the phoneme encoder)."""

    def __init__(self):
        super().__init__()
        feat_ssl, feat_domain_emb, feat_judge_emb, feat_rnn_h, feat_proj_h = 768, 128, 128, 512, 2048
        feat_cat = feat_ssl + feat_domain_emb + feat_judge_emb
        self.wav2vec2 = Wav2Vec2Model()
        self.domain_emb = nn.Parameter(data=torch.empty(1, feat_domain_emb), requires_grad=False)
        self.judge_emb = nn.Parameter(data=torch.empty(1, feat_judge_emb), requires_grad=False)
        self.blstm = nn.LSTM(input_size=feat_cat, hidden_size=feat_rnn_h, batch_first=True, bidirectional=True)
        self.projection = nn.Sequential(nn.Linear(feat_rnn_h * 2, feat_proj_h), nn.ReLU(), nn.Linear(feat_proj_h, 1))

    def forward(self, wave: Tensor) -> Tensor:
        """wave :: (B, T) float32 at 16 kHz  ->  predicted MOS :: (B,)"""
        unit_series = self.wav2vec2(wave)
        bsz, frm, _ = unit_series.size()
        domain_series = self.domain_emb.unsqueeze(1).expand(bsz, frm, -1)
        judge_series = self.judge_emb.unsqueeze(1).expand(bsz, frm, -1)
        cat_series = torch.cat([unit_series, domain_series, judge_series], dim=2)
        feat_series = self.blstm(cat_series)[0]
        score_series = self.projection(feat_series)
        return score_series.mean(dim=1).squeeze(1) * 2 + 3


class Wav2Vec2Model(nn.Module):
    def __init__(self):
        super().__init__()
        feat_h1, feat_h2 = 512, 768
        feature_enc_layers = [(feat_h1, 10, 5)] + [(feat_h1, 3, 2)] * 4 + [(feat_h1, 2, 2)] * 2
        self.feature_extractor = ConvFeatureExtractionModel(conv_layers=feature_enc_layers)
        self.layer_norm = nn.LayerNorm(feat_h1)
        self.post_extract_proj = nn.Linear(feat_h1, feat_h2)
        self.dropout_input = nn.Dropout(0.1)
        self.encoder = TransformerEncoder(feat_h2)
        self.mask_emb = nn.Parameter(torch.FloatTensor(feat_h2))

    def forward(self, source: Tensor):
        features = self.feature_extractor(source)
        features = features.transpose(1, 2)
        features = self.layer_norm(features)
        features = self.post_extract_proj(features)
        return self.encoder(features)


class ConvFeatureExtractionModel(nn.Module):
    def __init__(self, conv_layers: List[Tuple[int, int, int]]):
        super().__init__()

        def block(n_in: int, n_out: int, k: int, stride: int, is_group_norm: bool = False):
            if is_group_norm:
                return nn.Sequential(nn.Conv1d(n_in, n_out, k, stride=stride, bias=False), nn.Dropout(p=0.0),
                                     nn.GroupNorm(n_out, n_out, affine=True), nn.GELU())
            return nn.Sequential(nn.Conv1d(n_in, n_out, k, stride=stride, bias=False), nn.Dropout(p=0.0), nn.GELU())

        in_d = 1
        self.conv_layers = nn.ModuleList()
        for i, (dim, k, stride) in enumerate(conv_layers):
            self.conv_layers.append(block(in_d, dim, k, stride, is_group_norm=i == 0))
            in_d = dim

    def forward(self, series: Tensor) -> Tensor:
        series = series.unsqueeze(1)
        for conv in self.conv_layers:
            series = conv(series)
        return series


class TransformerEncoder(nn.Module):
    def __init__(self, feat: int):
        super().__init__()
        self.required_seq_len_multiple = 2
        self.pos_conv = nn.Sequential(
            nn.utils.weight_norm(nn.Conv1d(feat, feat, kernel_size=128, padding=128 // 2, groups=16), name="weight", dim=2),
            SamePad(128),
            nn.GELU(),
        )
        self.layer_norm = nn.LayerNorm(feat)
        self.layers = nn.ModuleList([TransformerSentenceEncoderLayer(feat, 3072, 12, 0.1, 0.1, 0.0) for _ in range(12)])

    def forward(self, x: Tensor) -> Tensor:
        x_conv = self.pos_conv(x.transpose(1, 2)).transpose(1, 2)
        x = x + x_conv
        x = self.layer_norm(x)
        x, pad_length = pad_to_multiple(x, self.required_seq_len_multiple, dim=-2, value=0)
        if pad_length > 0:
            padding_mask = x.new_zeros((x.size(0), x.size(1)), dtype=torch.bool)
            padding_mask[:, -pad_length:] = True
        else:
            padding_mask = None
        x = x.transpose(0, 1)
        for layer in self.layers:
            x = layer(x, padding_mask)
        x = x.transpose(0, 1)
        if pad_length > 0:
            x = x[:, :-pad_length]
        return x


class SamePad(nn.Module):
    def __init__(self, kernel_size: int):
        super().__init__()
        assert kernel_size % 2 == 0

    def forward(self, x: Tensor) -> Tensor:
        return x[:, :, :-1]


def pad_to_multiple(x: Optional[Tensor], multiple: int, dim: int = -1, value: float = 0) -> Tuple[Optional[Tensor], int]:
    if x is None:
        return None, 0
    tsz = x.size(dim)
    m = tsz / multiple
    remainder = math.ceil(m) * multiple - tsz
    if m.is_integer():
        return x, 0
    pad_offset = (0,) * (-1 - dim) * 2
    return F.pad(x, (*pad_offset, 0, remainder), value=value), remainder


class TransformerSentenceEncoderLayer(nn.Module):
    def __init__(self, embedding_dim: int, ffn_embedding_dim: int, num_attention_heads: int,
                 dropout: float, attention_dropout: float, activation_dropout: float) -> None:
        super().__init__()
        feat = embedding_dim
        self.self_attn = MultiheadAttention(feat, num_attention_heads, attention_dropout)
        self.dropout1 = nn.Dropout(dropout)
        self.dropout2 = nn.Dropout(activation_dropout)
        self.dropout3 = nn.Dropout(dropout)
        self.fc1 = nn.Linear(feat, ffn_embedding_dim)
        self.fc2 = nn.Linear(ffn_embedding_dim, feat)
        self.self_attn_layer_norm = nn.LayerNorm(feat)
        self.final_layer_norm = nn.LayerNorm(feat)

    def forward(self, x: Tensor, self_attn_padding_mask: Optional[Tensor]):
        residual = x
        x = self.self_attn(x, x, x, self_attn_padding_mask)
        x = self.dropout1(x)
        x = residual + x
        x = self.self_attn_layer_norm(x)
        residual = x
        x = F.gelu(self.fc1(x))
        x = self.dropout2(x)
        x = self.fc2(x)
        x = self.dropout3(x)
        x = residual + x
        return self.final_layer_norm(x)


class MultiheadAttention(nn.Module):
    def __init__(self, embed_dim: int, num_heads: int, dropout: float):
        super().__init__()
        self.embed_dim, self.num_heads, self.p_dropout = embed_dim, num_heads, dropout
        self.q_proj = nn.Linear(embed_dim, embed_dim, bias=True)
        self.k_proj = nn.Linear(embed_dim, embed_dim, bias=True)
        self.v_proj = nn.Linear(embed_dim, embed_dim, bias=True)
        self.out_proj = nn.Linear(embed_dim, embed_dim, bias=True)

    def forward(self, query: Tensor, key: Tensor, value: Tensor, key_padding_mask: Optional[Tensor]) -> Tensor:
        return F.multi_head_attention_forward(
            query=query, key=key, value=value,
            embed_dim_to_check=self.embed_dim, num_heads=self.num_heads,
            in_proj_weight=torch.empty([0]),
            in_proj_bias=torch.cat((self.q_proj.bias, self.k_proj.bias, self.v_proj.bias)),
            bias_k=None, bias_v=None, add_zero_attn=False,
            dropout_p=self.p_dropout,
            out_proj_weight=self.out_proj.weight, out_proj_bias=self.out_proj.bias,
            training=False,
            key_padding_mask=key_padding_mask.bool() if key_padding_mask is not None else None,
            need_weights=False, use_separate_proj_weight=True,
            q_proj_weight=self.q_proj.weight, k_proj_weight=self.k_proj.weight, v_proj_weight=self.v_proj.weight,
        )[0]


def load(weights_path: str) -> UTMOS22Strong:
    model = UTMOS22Strong()
    state = torch.load(weights_path, map_location="cpu", weights_only=True)
    model.load_state_dict(state)
    model.eval()
    return model
