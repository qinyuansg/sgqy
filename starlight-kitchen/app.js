(()=>{var Ty=Object.defineProperty;var Ay=(n,e)=>{for(var t in e)Ty(n,t,{get:e[t],enumerable:!0})};var Rm=0,Dd=1,Cm=2;var po=1,Pm=2,ba=3,Rr=0,Pn=1,Vn=2,$s=0,Ma=1,Cr=2,Nd=3,zd=4,wa=5;var Zs=100,Im=101,Lm=102,Dm=103,Nm=104,zm=200,Pr=201,Fm=202,Um=203,Fd=204,Js=205,Om=206,Bm=207,km=208,Hm=209,Gm=210,Vm=211,Wm=212,Xm=213,qm=214,_h=0,bh=1,Mh=2,ia=3,wh=4,Sh=5,Eh=6,Th=7,Ud=0,Ym=1,$m=2,Ss=0,Hl=1,Gl=2,Vl=3,mo=4,Wl=5,Xl=6,ql=7;var Od=300,go=301,Sa=302,Kh=303,eu=304,Gs=1e3,vs=1001,Ah=1002,Mn=1003,Zm=1004;var Yl=1005;var gi=1006,tu=1007;var js=1008;var ai=1009,Bd=1010,kd=1011,Ea=1012,nu=1013,us=1014,Yi=1015,wn=1016,iu=1017,su=1018,xo=1020,Hd=35902,Gd=35899,Vd=1021,Wd=1022,fs=1023,Vs=1026,Qs=1027,ru=1028,ou=1029,Ir=1030,au=1031;var lu=1033,$l=33776,Zl=33777,Jl=33778,jl=33779,cu=35840,hu=35841,uu=35842,fu=35843,du=36196,pu=37492,mu=37496,gu=37488,xu=37489,Ql=37490,yu=37491,vu=37808,_u=37809,bu=37810,Mu=37811,wu=37812,Su=37813,Eu=37814,Tu=37815,Au=37816,Ru=37817,Cu=37818,Pu=37819,Iu=37820,Lu=37821,Du=36492,Nu=36494,zu=36495,Fu=36283,Uu=36284,Kl=36285,Ou=36286;var ml=2300,Rh=2301,xh=2302,vd=2303,_d=2400,bd=2401,Md=2402;var Jm=3200;var Bu=0,jm=1,Ai="",xn="srgb",gl="srgb-linear",xl="linear",kt="srgb";var yh=7680;var Qm=519,Km=512,eg=513,tg=514,Xd=515,ng=516,ig=517,qd=518,Yd=519,sg=35044,Ta=35048;var $d="300 es",Xi=2e3,sa=2001;function Ry(n){for(let e=n.length-1;e>=0;--e)if(n[e]>=65535)return!0;return!1}function Cy(n){return ArrayBuffer.isView(n)&&!(n instanceof DataView)}function ra(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function rg(){let n=ra("canvas");return n.style.display="block",n}var X0={},oa=null;function Zd(...n){let e="THREE."+n.shift();oa?oa("log",e,...n):console.log(e,...n)}function og(n){let e=n[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=n[1];t&&t.isStackTrace?n[0]+=" "+t.getLocation():n[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return n}function lt(...n){n=og(n);let e="THREE."+n.shift();if(oa)oa("warn",e,...n);else{let t=n[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...n)}}function ht(...n){n=og(n);let e="THREE."+n.shift();if(oa)oa("error",e,...n);else{let t=n[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...n)}}function no(...n){let e=n.join(" ");e in X0||(X0[e]=!0,lt(...n))}function ag(n,e,t){return new Promise(function(i,s){function r(){switch(n.clientWaitSync(e,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:s();break;case n.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:i()}}setTimeout(r,t)})}var lg={[_h]:_h,[Mh]:Eh,[wh]:wh,[ia]:Sh,[bh]:bh,[Eh]:Mh,[Th]:Th,[Sh]:ia},bs=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){let i=this._listeners;return i===void 0?!1:i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){let i=this._listeners;if(i===void 0)return;let s=i[e];if(s!==void 0){let r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let i=t[e.type];if(i!==void 0){e.target=this;let s=i.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,e);e.target=null}}},ni=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],q0=1234567,ul=Math.PI/180,io=180/Math.PI;function yo(){let n=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(ni[n&255]+ni[n>>8&255]+ni[n>>16&255]+ni[n>>24&255]+"-"+ni[e&255]+ni[e>>8&255]+"-"+ni[e>>16&15|64]+ni[e>>24&255]+"-"+ni[t&63|128]+ni[t>>8&255]+"-"+ni[t>>16&255]+ni[t>>24&255]+ni[i&255]+ni[i>>8&255]+ni[i>>16&255]+ni[i>>24&255]).toLowerCase()}function Et(n,e,t){return Math.max(e,Math.min(t,n))}function Jd(n,e){return(n%e+e)%e}function Py(n,e,t,i,s){return i+(n-e)*(s-i)/(t-e)}function Iy(n,e,t){return n!==e?(t-n)/(e-n):0}function fl(n,e,t){return(1-t)*n+t*e}function Ly(n,e,t,i){return fl(n,e,1-Math.exp(-t*i))}function Dy(n,e=1){return e-Math.abs(Jd(n,e*2)-e)}function Ny(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*(3-2*n))}function zy(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*n*(n*(n*6-15)+10))}function Fy(n,e){return n+Math.floor(Math.random()*(e-n+1))}function Uy(n,e){return n+Math.random()*(e-n)}function Oy(n){return n*(.5-Math.random())}function By(n){n!==void 0&&(q0=n);let e=q0+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function ky(n){return n*ul}function Hy(n){return n*io}function Gy(n){return n>0&&Number.isInteger(n)&&2**Math.round(Math.log2(n))===n}function Vy(n){return Math.pow(2,Math.ceil(Math.log(n)/Math.LN2))}function jd(n){return Math.pow(2,Math.floor(Math.log(n)/Math.LN2))}function Wy(n,e,t,i,s){let r=Math.cos,o=Math.sin,a=r(t/2),l=o(t/2),c=r((e+i)/2),h=o((e+i)/2),u=r((e-i)/2),f=o((e-i)/2),d=r((i-e)/2),p=o((i-e)/2);switch(s){case"XYX":n.set(a*h,l*u,l*f,a*c);break;case"YZY":n.set(l*f,a*h,l*u,a*c);break;case"ZXZ":n.set(l*u,l*f,a*h,a*c);break;case"XZX":n.set(a*h,l*p,l*d,a*c);break;case"YXY":n.set(l*d,a*h,l*p,a*c);break;case"ZYZ":n.set(l*p,l*d,a*h,a*c);break;default:lt("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function Qd(n){switch(n.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function cg(n,e){if(e.constructor===Float32Array)return n;let t=Qd(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(n/t,-1)}function hg(n,e){if(e.constructor===Float32Array)return n;let t=Qd(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(n*t)}var vo={DEG2RAD:ul,RAD2DEG:io,generateUUID:yo,clamp:Et,euclideanModulo:Jd,mapLinear:Py,inverseLerp:Iy,lerp:fl,damp:Ly,pingpong:Dy,smoothstep:Ny,smootherstep:zy,randInt:Fy,randFloat:Uy,randFloatSpread:Oy,seededRandom:By,degToRad:ky,radToDeg:Hy,isPowerOfTwo:Gy,ceilPowerOfTwo:Vy,floorPowerOfTwo:jd,setQuaternionFromProperEuler:Wy,normalize:hg,denormalize:cg},sp=class sp{constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,i=this.y,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6],this.y=s[1]*t+s[4]*i+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=Et(this.x,e.x,t.x),this.y=Et(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=Et(this.x,e,t),this.y=Et(this.y,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Et(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(Et(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let i=Math.cos(t),s=Math.sin(t),r=this.x-e.x,o=this.y-e.y;return this.x=r*i-o*s+e.x,this.y=r*s+o*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};sp.prototype.isVector2=!0;var ae=sp,kn=class{constructor(e=0,t=0,i=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=s}static slerpFlat(e,t,i,s,r,o,a){let l=i[s+0],c=i[s+1],h=i[s+2],u=i[s+3],f=r[o+0],d=r[o+1],p=r[o+2],x=r[o+3];if(u!==x||l!==f||c!==d||h!==p){let m=l*f+c*d+h*p+u*x;m<0&&(f=-f,d=-d,p=-p,x=-x,m=-m);let g=1-a;if(m<.9995){let _=Math.acos(m),v=Math.sin(_);g=Math.sin(g*_)/v,a=Math.sin(a*_)/v,l=l*g+f*a,c=c*g+d*a,h=h*g+p*a,u=u*g+x*a}else{l=l*g+f*a,c=c*g+d*a,h=h*g+p*a,u=u*g+x*a;let _=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=_,c*=_,h*=_,u*=_}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,i,s,r,o){let a=i[s],l=i[s+1],c=i[s+2],h=i[s+3],u=r[o],f=r[o+1],d=r[o+2],p=r[o+3];return e[t]=a*p+h*u+l*d-c*f,e[t+1]=l*p+h*f+c*u-a*d,e[t+2]=c*p+h*d+a*f-l*u,e[t+3]=h*p-a*u-l*f-c*d,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,s){return this._x=e,this._y=t,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let i=e._x,s=e._y,r=e._z,o=e._order,a=Math.cos,l=Math.sin,c=a(i/2),h=a(s/2),u=a(r/2),f=l(i/2),d=l(s/2),p=l(r/2);switch(o){case"XYZ":this._x=f*h*u+c*d*p,this._y=c*d*u-f*h*p,this._z=c*h*p+f*d*u,this._w=c*h*u-f*d*p;break;case"YXZ":this._x=f*h*u+c*d*p,this._y=c*d*u-f*h*p,this._z=c*h*p-f*d*u,this._w=c*h*u+f*d*p;break;case"ZXY":this._x=f*h*u-c*d*p,this._y=c*d*u+f*h*p,this._z=c*h*p+f*d*u,this._w=c*h*u-f*d*p;break;case"ZYX":this._x=f*h*u-c*d*p,this._y=c*d*u+f*h*p,this._z=c*h*p-f*d*u,this._w=c*h*u+f*d*p;break;case"YZX":this._x=f*h*u+c*d*p,this._y=c*d*u+f*h*p,this._z=c*h*p-f*d*u,this._w=c*h*u-f*d*p;break;case"XZY":this._x=f*h*u-c*d*p,this._y=c*d*u-f*h*p,this._z=c*h*p+f*d*u,this._w=c*h*u+f*d*p;break;default:lt("Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let i=t/2,s=Math.sin(i);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,i=t[0],s=t[4],r=t[8],o=t[1],a=t[5],l=t[9],c=t[2],h=t[6],u=t[10],f=i+a+u;if(f>0){let d=.5/Math.sqrt(f+1);this._w=.25/d,this._x=(h-l)*d,this._y=(r-c)*d,this._z=(o-s)*d}else if(i>a&&i>u){let d=2*Math.sqrt(1+i-a-u);this._w=(h-l)/d,this._x=.25*d,this._y=(s+o)/d,this._z=(r+c)/d}else if(a>u){let d=2*Math.sqrt(1+a-i-u);this._w=(r-c)/d,this._x=(s+o)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+u-i-a);this._w=(o-s)/d,this._x=(r+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(Et(this.dot(e),-1,1)))}rotateTowards(e,t){let i=this.angleTo(e);if(i===0)return this;let s=Math.min(1,t/i);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let i=e._x,s=e._y,r=e._z,o=e._w,a=t._x,l=t._y,c=t._z,h=t._w;return this._x=i*h+o*a+s*c-r*l,this._y=s*h+o*l+r*a-i*c,this._z=r*h+o*c+i*l-s*a,this._w=o*h-i*a-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){let i=e._x,s=e._y,r=e._z,o=e._w,a=this.dot(e);a<0&&(i=-i,s=-s,r=-r,o=-o,a=-a);let l=1-t;if(a<.9995){let c=Math.acos(a),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+i*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this._onChangeCallback()}else this._x=this._x*l+i*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this.normalize();return this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},rp=class rp{constructor(e=0,t=0,i=0){this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Y0.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Y0.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*i+r[6]*s,this.y=r[1]*t+r[4]*i+r[7]*s,this.z=r[2]*t+r[5]*i+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,i=this.y,s=this.z,r=e.elements,o=1/(r[3]*t+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*i+r[8]*s+r[12])*o,this.y=(r[1]*t+r[5]*i+r[9]*s+r[13])*o,this.z=(r[2]*t+r[6]*i+r[10]*s+r[14])*o,this}applyQuaternion(e){let t=this.x,i=this.y,s=this.z,r=e.x,o=e.y,a=e.z,l=e.w,c=2*(o*s-a*i),h=2*(a*t-r*s),u=2*(r*i-o*t);return this.x=t+l*c+o*u-a*h,this.y=i+l*h+a*c-r*u,this.z=s+l*u+r*h-o*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*i+r[8]*s,this.y=r[1]*t+r[5]*i+r[9]*s,this.z=r[2]*t+r[6]*i+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=Et(this.x,e.x,t.x),this.y=Et(this.y,e.y,t.y),this.z=Et(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=Et(this.x,e,t),this.y=Et(this.y,e,t),this.z=Et(this.z,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Et(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let i=e.x,s=e.y,r=e.z,o=t.x,a=t.y,l=t.z;return this.x=s*l-r*a,this.y=r*o-i*l,this.z=i*a-s*o,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return Jf.copy(this).projectOnVector(e),this.sub(Jf)}reflect(e){return this.sub(Jf.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(Et(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y,s=this.z-e.z;return t*t+i*i+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){let s=Math.sin(t)*e;return this.x=s*Math.sin(i),this.y=Math.cos(t)*e,this.z=s*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};rp.prototype.isVector3=!0;var D=rp,Jf=new D,Y0=new kn,op=class op{constructor(e,t,i,s,r,o,a,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,o,a,l,c)}set(e,t,i,s,r,o,a,l,c){let h=this.elements;return h[0]=e,h[1]=s,h[2]=a,h[3]=t,h[4]=r,h[5]=l,h[6]=i,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,s=t.elements,r=this.elements,o=i[0],a=i[3],l=i[6],c=i[1],h=i[4],u=i[7],f=i[2],d=i[5],p=i[8],x=s[0],m=s[3],g=s[6],_=s[1],v=s[4],y=s[7],S=s[2],M=s[5],b=s[8];return r[0]=o*x+a*_+l*S,r[3]=o*m+a*v+l*M,r[6]=o*g+a*y+l*b,r[1]=c*x+h*_+u*S,r[4]=c*m+h*v+u*M,r[7]=c*g+h*y+u*b,r[2]=f*x+d*_+p*S,r[5]=f*m+d*v+p*M,r[8]=f*g+d*y+p*b,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8];return t*o*h-t*a*c-i*r*h+i*a*l+s*r*c-s*o*l}invert(){let e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=h*o-a*c,f=a*l-h*r,d=c*r-o*l,p=t*u+i*f+s*d;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/p;return e[0]=u*x,e[1]=(s*c-h*i)*x,e[2]=(a*i-s*o)*x,e[3]=f*x,e[4]=(h*t-s*l)*x,e[5]=(s*r-a*t)*x,e[6]=d*x,e[7]=(i*l-c*t)*x,e[8]=(o*t-i*r)*x,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,s,r,o,a){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*o+c*a)+o+e,-s*c,s*l,-s*(-c*o+l*a)+a+t,0,0,1),this}scale(e,t){return no("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(jf.makeScale(e,t)),this}rotate(e){return no("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(jf.makeRotation(-e)),this}translate(e,t){return no("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(jf.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,i=e.elements;for(let s=0;s<9;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}};op.prototype.isMatrix3=!0;var ut=op,jf=new ut,$0=new ut().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Z0=new ut().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Xy(){let n={enabled:!0,workingColorSpace:gl,spaces:{},convert:function(s,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===kt&&(s.r=Hs(s.r),s.g=Hs(s.g),s.b=Hs(s.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===kt&&(s.r=na(s.r),s.g=na(s.g),s.b=na(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Ai?xl:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,o){return s.copy(this.spaces[o].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[gl]:{primaries:e,whitePoint:i,transfer:xl,toXYZ:$0,fromXYZ:Z0,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:xn},outputColorSpaceConfig:{drawingBufferColorSpace:xn}},[xn]:{primaries:e,whitePoint:i,transfer:kt,toXYZ:$0,fromXYZ:Z0,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:xn}}}),n}var At=Xy();function Hs(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function na(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}var Ho,Ch=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{Ho===void 0&&(Ho=ra("canvas")),Ho.width=e.width,Ho.height=e.height;let s=Ho.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),i=Ho}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=ra("canvas");t.width=e.width,t.height=e.height;let i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let s=i.getImageData(0,0,e.width,e.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=Hs(r[o]/255)*255;return i.putImageData(s,0,0),t}else if(e.data){let t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(Hs(t[i]/255)*255):t[i]=Hs(t[i]);return{data:t,width:e.width,height:e.height}}else return lt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},qy=0,aa=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:qy++}),this.uuid=yo(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push(Qf(s[o].image)):r.push(Qf(s[o]))}else r=Qf(s);i.url=r}return t||(e.images[this.uuid]=i),i}};function Qf(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?Ch.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(lt("Texture: Unable to serialize Texture."),{})}var Yy=0,Kf=new D,si=class n extends bs{constructor(e=n.DEFAULT_IMAGE,t=n.DEFAULT_MAPPING,i=vs,s=vs,r=gi,o=js,a=fs,l=ai,c=n.DEFAULT_ANISOTROPY,h=Ai){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Yy++}),this.uuid=yo(),this.name="",this.source=new aa(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new ae(0,0),this.repeat=new ae(1,1),this.center=new ae(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new ut,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Kf).x}get height(){return this.source.getSize(Kf).y}get depth(){return this.source.getSize(Kf).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let i=e[t];if(i===void 0){lt(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){lt(`Texture.setValues(): property '${t}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Od)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Gs:e.x=e.x-Math.floor(e.x);break;case vs:e.x=e.x<0?0:1;break;case Ah:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Gs:e.y=e.y-Math.floor(e.y);break;case vs:e.y=e.y<0?0:1;break;case Ah:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};si.DEFAULT_IMAGE=null;si.DEFAULT_MAPPING=Od;si.DEFAULT_ANISOTROPY=1;var ap=class ap{constructor(e=0,t=0,i=0,s=1){this.x=e,this.y=t,this.z=i,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,s){return this.x=e,this.y=t,this.z=i,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,i=this.y,s=this.z,r=this.w,o=e.elements;return this.x=o[0]*t+o[4]*i+o[8]*s+o[12]*r,this.y=o[1]*t+o[5]*i+o[9]*s+o[13]*r,this.z=o[2]*t+o[6]*i+o[10]*s+o[14]*r,this.w=o[3]*t+o[7]*i+o[11]*s+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,i,s,r,l=e.elements,c=l[0],h=l[4],u=l[8],f=l[1],d=l[5],p=l[9],x=l[2],m=l[6],g=l[10];if(Math.abs(h-f)<.01&&Math.abs(u-x)<.01&&Math.abs(p-m)<.01){if(Math.abs(h+f)<.1&&Math.abs(u+x)<.1&&Math.abs(p+m)<.1&&Math.abs(c+d+g-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let v=(c+1)/2,y=(d+1)/2,S=(g+1)/2,M=(h+f)/4,b=(u+x)/4,w=(p+m)/4;return v>y&&v>S?v<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(v),s=M/i,r=b/i):y>S?y<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),i=M/s,r=w/s):S<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(S),i=b/r,s=w/r),this.set(i,s,r,t),this}let _=Math.sqrt((m-p)*(m-p)+(u-x)*(u-x)+(f-h)*(f-h));return Math.abs(_)<.001&&(_=1),this.x=(m-p)/_,this.y=(u-x)/_,this.z=(f-h)/_,this.w=Math.acos((c+d+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=Et(this.x,e.x,t.x),this.y=Et(this.y,e.y,t.y),this.z=Et(this.z,e.z,t.z),this.w=Et(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=Et(this.x,e,t),this.y=Et(this.y,e,t),this.z=Et(this.z,e,t),this.w=Et(this.w,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Et(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};ap.prototype.isVector4=!0;var an=ap,Ph=class extends bs{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:gi,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new an(0,0,e,t),this.scissorTest=!1,this.viewport=new an(0,0,e,t),this.textures=[];let s=i.count;for(let r=0;r<s;r++)this.textures[r]=new si({width:e,height:t,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:gi,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=e,this.textures[s].image.height=t,this.textures[s].image.depth=i,this.textures[s].isData3DTexture!==!0&&(this.textures[s].isArrayTexture=this.textures[s].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let s=Object.assign({},e.textures[t].image);this.textures[t].source=new aa(s)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},hn=class extends Ph{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}},yl=class extends si{constructor(e=null,t=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=Mn,this.minFilter=Mn,this.wrapR=vs,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var Ih=class extends si{constructor(e=null,t=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=Mn,this.minFilter=Mn,this.wrapR=vs,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var Qh=class Qh{constructor(e,t,i,s,r,o,a,l,c,h,u,f,d,p,x,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,o,a,l,c,h,u,f,d,p,x,m)}set(e,t,i,s,r,o,a,l,c,h,u,f,d,p,x,m){let g=this.elements;return g[0]=e,g[4]=t,g[8]=i,g[12]=s,g[1]=r,g[5]=o,g[9]=a,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=f,g[3]=d,g[7]=p,g[11]=x,g[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new Qh().fromArray(this.elements)}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){let t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),i.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,i=e.elements,s=1/Go.setFromMatrixColumn(e,0).length(),r=1/Go.setFromMatrixColumn(e,1).length(),o=1/Go.setFromMatrixColumn(e,2).length();return t[0]=i[0]*s,t[1]=i[1]*s,t[2]=i[2]*s,t[3]=0,t[4]=i[4]*r,t[5]=i[5]*r,t[6]=i[6]*r,t[7]=0,t[8]=i[8]*o,t[9]=i[9]*o,t[10]=i[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,i=e.x,s=e.y,r=e.z,o=Math.cos(i),a=Math.sin(i),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(e.order==="XYZ"){let f=o*h,d=o*u,p=a*h,x=a*u;t[0]=l*h,t[4]=-l*u,t[8]=c,t[1]=d+p*c,t[5]=f-x*c,t[9]=-a*l,t[2]=x-f*c,t[6]=p+d*c,t[10]=o*l}else if(e.order==="YXZ"){let f=l*h,d=l*u,p=c*h,x=c*u;t[0]=f+x*a,t[4]=p*a-d,t[8]=o*c,t[1]=o*u,t[5]=o*h,t[9]=-a,t[2]=d*a-p,t[6]=x+f*a,t[10]=o*l}else if(e.order==="ZXY"){let f=l*h,d=l*u,p=c*h,x=c*u;t[0]=f-x*a,t[4]=-o*u,t[8]=p+d*a,t[1]=d+p*a,t[5]=o*h,t[9]=x-f*a,t[2]=-o*c,t[6]=a,t[10]=o*l}else if(e.order==="ZYX"){let f=o*h,d=o*u,p=a*h,x=a*u;t[0]=l*h,t[4]=p*c-d,t[8]=f*c+x,t[1]=l*u,t[5]=x*c+f,t[9]=d*c-p,t[2]=-c,t[6]=a*l,t[10]=o*l}else if(e.order==="YZX"){let f=o*l,d=o*c,p=a*l,x=a*c;t[0]=l*h,t[4]=x-f*u,t[8]=p*u+d,t[1]=u,t[5]=o*h,t[9]=-a*h,t[2]=-c*h,t[6]=d*u+p,t[10]=f-x*u}else if(e.order==="XZY"){let f=o*l,d=o*c,p=a*l,x=a*c;t[0]=l*h,t[4]=-u,t[8]=c*h,t[1]=f*u+x,t[5]=o*h,t[9]=d*u-p,t[2]=p*u-d,t[6]=a*h,t[10]=x*u+f}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose($y,e,Zy)}lookAt(e,t,i){let s=this.elements;return zi.subVectors(e,t),zi.lengthSq()===0&&(zi.z=1),zi.normalize(),mr.crossVectors(i,zi),mr.lengthSq()===0&&(Math.abs(i.z)===1?zi.x+=1e-4:zi.z+=1e-4,zi.normalize(),mr.crossVectors(i,zi)),mr.normalize(),qc.crossVectors(zi,mr),s[0]=mr.x,s[4]=qc.x,s[8]=zi.x,s[1]=mr.y,s[5]=qc.y,s[9]=zi.y,s[2]=mr.z,s[6]=qc.z,s[10]=zi.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,s=t.elements,r=this.elements,o=i[0],a=i[4],l=i[8],c=i[12],h=i[1],u=i[5],f=i[9],d=i[13],p=i[2],x=i[6],m=i[10],g=i[14],_=i[3],v=i[7],y=i[11],S=i[15],M=s[0],b=s[4],w=s[8],E=s[12],C=s[1],L=s[5],T=s[9],R=s[13],P=s[2],F=s[6],H=s[10],B=s[14],Q=s[3],Z=s[7],ee=s[11],re=s[15];return r[0]=o*M+a*C+l*P+c*Q,r[4]=o*b+a*L+l*F+c*Z,r[8]=o*w+a*T+l*H+c*ee,r[12]=o*E+a*R+l*B+c*re,r[1]=h*M+u*C+f*P+d*Q,r[5]=h*b+u*L+f*F+d*Z,r[9]=h*w+u*T+f*H+d*ee,r[13]=h*E+u*R+f*B+d*re,r[2]=p*M+x*C+m*P+g*Q,r[6]=p*b+x*L+m*F+g*Z,r[10]=p*w+x*T+m*H+g*ee,r[14]=p*E+x*R+m*B+g*re,r[3]=_*M+v*C+y*P+S*Q,r[7]=_*b+v*L+y*F+S*Z,r[11]=_*w+v*T+y*H+S*ee,r[15]=_*E+v*R+y*B+S*re,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[4],s=e[8],r=e[12],o=e[1],a=e[5],l=e[9],c=e[13],h=e[2],u=e[6],f=e[10],d=e[14],p=e[3],x=e[7],m=e[11],g=e[15],_=l*d-c*f,v=a*d-c*u,y=a*f-l*u,S=o*d-c*h,M=o*f-l*h,b=o*u-a*h;return t*(x*_-m*v+g*y)-i*(p*_-m*S+g*M)+s*(p*v-x*S+g*b)-r*(p*y-x*M+m*b)}determinantAffine(){let e=this.elements,t=e[0],i=e[4],s=e[8],r=e[1],o=e[5],a=e[9],l=e[2],c=e[6],h=e[10];return t*(o*h-a*c)-i*(r*h-a*l)+s*(r*c-o*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=i),this}invert(){let e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=e[9],f=e[10],d=e[11],p=e[12],x=e[13],m=e[14],g=e[15],_=t*a-i*o,v=t*l-s*o,y=t*c-r*o,S=i*l-s*a,M=i*c-r*a,b=s*c-r*l,w=h*x-u*p,E=h*m-f*p,C=h*g-d*p,L=u*m-f*x,T=u*g-d*x,R=f*g-d*m,P=_*R-v*T+y*L+S*C-M*E+b*w;if(P===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let F=1/P;return e[0]=(a*R-l*T+c*L)*F,e[1]=(s*T-i*R-r*L)*F,e[2]=(x*b-m*M+g*S)*F,e[3]=(f*M-u*b-d*S)*F,e[4]=(l*C-o*R-c*E)*F,e[5]=(t*R-s*C+r*E)*F,e[6]=(m*y-p*b-g*v)*F,e[7]=(h*b-f*y+d*v)*F,e[8]=(o*T-a*C+c*w)*F,e[9]=(i*C-t*T-r*w)*F,e[10]=(p*M-x*y+g*_)*F,e[11]=(u*y-h*M-d*_)*F,e[12]=(a*E-o*L-l*w)*F,e[13]=(t*L-i*E+s*w)*F,e[14]=(x*v-p*S-m*_)*F,e[15]=(h*S-u*v+f*_)*F,this}scale(e){let t=this.elements,i=e.x,s=e.y,r=e.z;return t[0]*=i,t[4]*=s,t[8]*=r,t[1]*=i,t[5]*=s,t[9]*=r,t[2]*=i,t[6]*=s,t[10]*=r,t[3]*=i,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,s))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let i=Math.cos(t),s=Math.sin(t),r=1-i,o=e.x,a=e.y,l=e.z,c=r*o,h=r*a;return this.set(c*o+i,c*a-s*l,c*l+s*a,0,c*a+s*l,h*a+i,h*l-s*o,0,c*l-s*a,h*l+s*o,r*l*l+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,s,r,o){return this.set(1,i,r,0,e,1,o,0,t,s,1,0,0,0,0,1),this}compose(e,t,i){let s=this.elements,r=t._x,o=t._y,a=t._z,l=t._w,c=r+r,h=o+o,u=a+a,f=r*c,d=r*h,p=r*u,x=o*h,m=o*u,g=a*u,_=l*c,v=l*h,y=l*u,S=i.x,M=i.y,b=i.z;return s[0]=(1-(x+g))*S,s[1]=(d+y)*S,s[2]=(p-v)*S,s[3]=0,s[4]=(d-y)*M,s[5]=(1-(f+g))*M,s[6]=(m+_)*M,s[7]=0,s[8]=(p+v)*b,s[9]=(m-_)*b,s[10]=(1-(f+x))*b,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,i){let s=this.elements;e.x=s[12],e.y=s[13],e.z=s[14];let r=this.determinantAffine();if(r===0)return i.set(1,1,1),t.identity(),this;let o=Go.set(s[0],s[1],s[2]).length(),a=Go.set(s[4],s[5],s[6]).length(),l=Go.set(s[8],s[9],s[10]).length();r<0&&(o=-o),as.copy(this);let c=1/o,h=1/a,u=1/l;return as.elements[0]*=c,as.elements[1]*=c,as.elements[2]*=c,as.elements[4]*=h,as.elements[5]*=h,as.elements[6]*=h,as.elements[8]*=u,as.elements[9]*=u,as.elements[10]*=u,t.setFromRotationMatrix(as),i.x=o,i.y=a,i.z=l,this}makePerspective(e,t,i,s,r,o,a=Xi,l=!1){let c=this.elements,h=2*r/(t-e),u=2*r/(i-s),f=(t+e)/(t-e),d=(i+s)/(i-s),p,x;if(l)p=r/(o-r),x=o*r/(o-r);else if(a===Xi)p=-(o+r)/(o-r),x=-2*o*r/(o-r);else if(a===sa)p=-o/(o-r),x=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=f,c[12]=0,c[1]=0,c[5]=u,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=x,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,i,s,r,o,a=Xi,l=!1){let c=this.elements,h=2/(t-e),u=2/(i-s),f=-(t+e)/(t-e),d=-(i+s)/(i-s),p,x;if(l)p=1/(o-r),x=o/(o-r);else if(a===Xi)p=-2/(o-r),x=-(o+r)/(o-r);else if(a===sa)p=-1/(o-r),x=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=0,c[12]=f,c[1]=0,c[5]=u,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=p,c[14]=x,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,i=e.elements;for(let s=0;s<16;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}};Qh.prototype.isMatrix4=!0;var _t=Qh,Go=new D,as=new _t,$y=new D(0,0,0),Zy=new D(1,1,1),mr=new D,qc=new D,zi=new D,J0=new _t,j0=new kn,Oi=class n{constructor(e=0,t=0,i=0,s=n.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,s=this._order){return this._x=e,this._y=t,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){let s=e.elements,r=s[0],o=s[4],a=s[8],l=s[1],c=s[5],h=s[9],u=s[2],f=s[6],d=s[10];switch(t){case"XYZ":this._y=Math.asin(Et(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(f,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Et(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(Et(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-u,d),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Et(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(f,d),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(Et(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(a,d));break;case"XZY":this._z=Math.asin(-Et(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(f,c),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,d),this._y=0);break;default:lt("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return J0.makeRotationFromQuaternion(e),this.setFromRotationMatrix(J0,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return j0.setFromEuler(this),this.setFromQuaternion(j0,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Oi.DEFAULT_ORDER="XYZ";var la=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},Jy=0,Q0=new D,Vo=new kn,Fs=new _t,Yc=new D,sl=new D,jy=new D,Qy=new kn,K0=new D(1,0,0),em=new D(0,1,0),tm=new D(0,0,1),nm={type:"added"},Ky={type:"removed"},Wo={type:"childadded",child:null},ed={type:"childremoved",child:null},Hn=class n extends bs{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Jy++}),this.uuid=yo(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=n.DEFAULT_UP.clone();let e=new D,t=new Oi,i=new kn,s=new D(1,1,1);function r(){i.setFromEuler(t,!1)}function o(){t.setFromQuaternion(i,void 0,!1)}t._onChange(r),i._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new _t},normalMatrix:{value:new ut}}),this.matrix=new _t,this.matrixWorld=new _t,this.matrixAutoUpdate=n.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=n.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new la,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Vo.setFromAxisAngle(e,t),this.quaternion.multiply(Vo),this}rotateOnWorldAxis(e,t){return Vo.setFromAxisAngle(e,t),this.quaternion.premultiply(Vo),this}rotateX(e){return this.rotateOnAxis(K0,e)}rotateY(e){return this.rotateOnAxis(em,e)}rotateZ(e){return this.rotateOnAxis(tm,e)}translateOnAxis(e,t){return Q0.copy(e).applyQuaternion(this.quaternion),this.position.add(Q0.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(K0,e)}translateY(e){return this.translateOnAxis(em,e)}translateZ(e){return this.translateOnAxis(tm,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Fs.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?Yc.copy(e):Yc.set(e,t,i);let s=this.parent;this.updateWorldMatrix(!0,!1),sl.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Fs.lookAt(sl,Yc,this.up):Fs.lookAt(Yc,sl,this.up),this.quaternion.setFromRotationMatrix(Fs),s&&(Fs.extractRotation(s.matrixWorld),Vo.setFromRotationMatrix(Fs),this.quaternion.premultiply(Vo.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(ht("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(nm),Wo.child=e,this.dispatchEvent(Wo),Wo.child=null):ht("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Ky),ed.child=e,this.dispatchEvent(ed),ed.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Fs.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Fs.multiply(e.parent.matrixWorld)),e.applyMatrix4(Fs),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(nm),Wo.child=e,this.dispatchEvent(Wo),Wo.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,s=this.children.length;i<s;i++){let o=this.children[i].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);let s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(sl,e,jy),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(sl,Qy,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,i=e.y,s=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*i-r[8]*s,r[13]+=i-r[1]*t-r[5]*i-r[9]*s,r[14]+=s-r[2]*t-r[6]*i-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t,i=!1){let s=this.parent;if(e===!0&&s!==null&&s.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),t===!0){let r=this.children;for(let o=0,a=r.length;o<a;o++)r[o].updateWorldMatrix(!1,!0,i)}}toJSON(e){let t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(a=>({...a})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(e.shapes,u)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(r(e.materials,this.material[l]));s.material=a}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){let l=this.animations[a];s.animations.push(r(e.animations,l))}}if(t){let a=o(e.geometries),l=o(e.materials),c=o(e.textures),h=o(e.images),u=o(e.shapes),f=o(e.skeletons),d=o(e.animations),p=o(e.nodes);a.length>0&&(i.geometries=a),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),f.length>0&&(i.skeletons=f),d.length>0&&(i.animations=d),p.length>0&&(i.nodes=p)}return i.object=s,i;function o(a){let l=[];for(let c in a){let h=a[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){let s=e.children[i];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};Hn.DEFAULT_UP=new D(0,1,0);Hn.DEFAULT_MATRIX_AUTO_UPDATE=!0;Hn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var gt=class extends Hn{constructor(){super(),this.isGroup=!0,this.type="Group"}},ev={type:"move"},ca=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new gt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new gt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new D,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new D),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new gt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new D,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new D,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let s=null,r=null,o=null,a=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){o=!0;for(let x of e.hand.values()){let m=t.getJointPose(x,i),g=this._getHandJoint(c,x);m!==null&&(g.matrix.fromArray(m.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=m.radius),g.visible=m!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],f=h.position.distanceTo(u.position),d=.02,p=.005;c.inputState.pinching&&f>d+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&f<=d-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));a!==null&&(s=t.getPose(e.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(ev)))}return a!==null&&(a.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let i=new gt;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}},ug={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},gr={h:0,s:0,l:0},$c={h:0,s:0,l:0};function td(n,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?n+(e-n)*6*t:t<1/2?e:t<2/3?n+(e-n)*6*(2/3-t):n}var ye=class{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=xn){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,At.colorSpaceToWorking(this,t),this}setRGB(e,t,i,s=At.workingColorSpace){return this.r=e,this.g=t,this.b=i,At.colorSpaceToWorking(this,s),this}setHSL(e,t,i,s=At.workingColorSpace){if(e=Jd(e,1),t=Et(t,0,1),i=Et(i,0,1),t===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+t):i+t-i*t,o=2*i-r;this.r=td(o,r,e+1/3),this.g=td(o,r,e),this.b=td(o,r,e-1/3)}return At.colorSpaceToWorking(this,s),this}setStyle(e,t=xn){function i(r){r!==void 0&&parseFloat(r)<1&&lt("Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:lt("Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(r,16),t);lt("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=xn){let i=ug[e.toLowerCase()];return i!==void 0?this.setHex(i,t):lt("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Hs(e.r),this.g=Hs(e.g),this.b=Hs(e.b),this}copyLinearToSRGB(e){return this.r=na(e.r),this.g=na(e.g),this.b=na(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=xn){return At.workingToColorSpace(ii.copy(this),e),Math.round(Et(ii.r*255,0,255))*65536+Math.round(Et(ii.g*255,0,255))*256+Math.round(Et(ii.b*255,0,255))}getHexString(e=xn){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=At.workingColorSpace){At.workingToColorSpace(ii.copy(this),t);let i=ii.r,s=ii.g,r=ii.b,o=Math.max(i,s,r),a=Math.min(i,s,r),l,c,h=(a+o)/2;if(a===o)l=0,c=0;else{let u=o-a;switch(c=h<=.5?u/(o+a):u/(2-o-a),o){case i:l=(s-r)/u+(s<r?6:0);break;case s:l=(r-i)/u+2;break;case r:l=(i-s)/u+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=At.workingColorSpace){return At.workingToColorSpace(ii.copy(this),t),e.r=ii.r,e.g=ii.g,e.b=ii.b,e}getStyle(e=xn){At.workingToColorSpace(ii.copy(this),e);let t=ii.r,i=ii.g,s=ii.b;return e!==xn?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(e,t,i){return this.getHSL(gr),this.setHSL(gr.h+e,gr.s+t,gr.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(gr),e.getHSL($c);let i=fl(gr.h,$c.h,t),s=fl(gr.s,$c.s,t),r=fl(gr.l,$c.l,t);return this.setHSL(i,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,i=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*i+r[6]*s,this.g=r[1]*t+r[4]*i+r[7]*s,this.b=r[2]*t+r[5]*i+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},ii=new ye;ye.NAMES=ug;var vl=class n{constructor(e,t=25e-5){this.isFogExp2=!0,this.name="",this.color=new ye(e),this.density=t}clone(){return new n(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}};var so=class extends Hn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Oi,this.environmentIntensity=1,this.environmentRotation=new Oi,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},ls=new D,Us=new D,nd=new D,Os=new D,Xo=new D,qo=new D,im=new D,id=new D,sd=new D,rd=new D,od=new an,ad=new an,ld=new an,_r=class n{constructor(e=new D,t=new D,i=new D){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,s){s.subVectors(i,t),ls.subVectors(e,t),s.cross(ls);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,i,s,r){ls.subVectors(s,t),Us.subVectors(i,t),nd.subVectors(e,t);let o=ls.dot(ls),a=ls.dot(Us),l=ls.dot(nd),c=Us.dot(Us),h=Us.dot(nd),u=o*c-a*a;if(u===0)return r.set(0,0,0),null;let f=1/u,d=(c*l-a*h)*f,p=(o*h-a*l)*f;return r.set(1-d-p,p,d)}static containsPoint(e,t,i,s){return this.getBarycoord(e,t,i,s,Os)===null?!1:Os.x>=0&&Os.y>=0&&Os.x+Os.y<=1}static getInterpolation(e,t,i,s,r,o,a,l){return this.getBarycoord(e,t,i,s,Os)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Os.x),l.addScaledVector(o,Os.y),l.addScaledVector(a,Os.z),l)}static getInterpolatedAttribute(e,t,i,s,r,o){return od.setScalar(0),ad.setScalar(0),ld.setScalar(0),od.fromBufferAttribute(e,t),ad.fromBufferAttribute(e,i),ld.fromBufferAttribute(e,s),o.setScalar(0),o.addScaledVector(od,r.x),o.addScaledVector(ad,r.y),o.addScaledVector(ld,r.z),o}static isFrontFacing(e,t,i,s){return ls.subVectors(i,t),Us.subVectors(e,t),ls.cross(Us).dot(s)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,s){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,i,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return ls.subVectors(this.c,this.b),Us.subVectors(this.a,this.b),ls.cross(Us).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return n.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return n.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,s,r){return n.getInterpolation(e,this.a,this.b,this.c,t,i,s,r)}containsPoint(e){return n.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return n.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let i=this.a,s=this.b,r=this.c,o,a;Xo.subVectors(s,i),qo.subVectors(r,i),id.subVectors(e,i);let l=Xo.dot(id),c=qo.dot(id);if(l<=0&&c<=0)return t.copy(i);sd.subVectors(e,s);let h=Xo.dot(sd),u=qo.dot(sd);if(h>=0&&u<=h)return t.copy(s);let f=l*u-h*c;if(f<=0&&l>=0&&h<=0&&l-h>0)return o=l/(l-h),t.copy(i).addScaledVector(Xo,o);rd.subVectors(e,r);let d=Xo.dot(rd),p=qo.dot(rd);if(p>=0&&d<=p)return t.copy(r);let x=d*c-l*p;if(x<=0&&c>=0&&p<=0)return a=c/(c-p),t.copy(i).addScaledVector(qo,a);let m=h*p-d*u;if(m<=0&&u-h>=0&&d-p>=0)return im.subVectors(r,s),a=(u-h)/(u-h+(d-p)),t.copy(s).addScaledVector(im,a);let g=1/(m+x+f);return o=x*g,a=f*g,t.copy(i).addScaledVector(Xo,o).addScaledVector(qo,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},xi=class{constructor(e=new D(1/0,1/0,1/0),t=new D(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(cs.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(cs.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let i=cs.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let r=i.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,cs):cs.fromBufferAttribute(r,o),cs.applyMatrix4(e.matrixWorld),this.expandByPoint(cs);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Zc.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Zc.copy(i.boundingBox)),Zc.applyMatrix4(e.matrixWorld),this.union(Zc)}let s=e.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,cs),cs.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(rl),Jc.subVectors(this.max,rl),Yo.subVectors(e.a,rl),$o.subVectors(e.b,rl),Zo.subVectors(e.c,rl),xr.subVectors($o,Yo),yr.subVectors(Zo,$o),Qr.subVectors(Yo,Zo);let t=[0,-xr.z,xr.y,0,-yr.z,yr.y,0,-Qr.z,Qr.y,xr.z,0,-xr.x,yr.z,0,-yr.x,Qr.z,0,-Qr.x,-xr.y,xr.x,0,-yr.y,yr.x,0,-Qr.y,Qr.x,0];return!cd(t,Yo,$o,Zo,Jc)||(t=[1,0,0,0,1,0,0,0,1],!cd(t,Yo,$o,Zo,Jc))?!1:(jc.crossVectors(xr,yr),t=[jc.x,jc.y,jc.z],cd(t,Yo,$o,Zo,Jc))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,cs).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(cs).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Bs[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Bs[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Bs[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Bs[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Bs[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Bs[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Bs[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Bs[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Bs),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},Bs=[new D,new D,new D,new D,new D,new D,new D,new D],cs=new D,Zc=new xi,Yo=new D,$o=new D,Zo=new D,xr=new D,yr=new D,Qr=new D,rl=new D,Jc=new D,jc=new D,Kr=new D;function cd(n,e,t,i,s){for(let r=0,o=n.length-3;r<=o;r+=3){Kr.fromArray(n,r);let a=s.x*Math.abs(Kr.x)+s.y*Math.abs(Kr.y)+s.z*Math.abs(Kr.z),l=e.dot(Kr),c=t.dot(Kr),h=i.dot(Kr);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}var bn=new D,Qc=new ae,tv=0,Vt=class extends bs{constructor(e,t,i=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:tv++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=sg,this.updateRanges=[],this.gpuType=Yi,this.version=0,this._normalizationScale=e!==void 0?Qd(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[i+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)Qc.fromBufferAttribute(this,t),Qc.applyMatrix3(e),this.setXY(t,Qc.x,Qc.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)bn.fromBufferAttribute(this,t),bn.applyMatrix3(e),this.setXYZ(t,bn.x,bn.y,bn.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)bn.fromBufferAttribute(this,t),bn.applyMatrix4(e),this.setXYZ(t,bn.x,bn.y,bn.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)bn.fromBufferAttribute(this,t),bn.applyNormalMatrix(e),this.setXYZ(t,bn.x,bn.y,bn.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)bn.fromBufferAttribute(this,t),bn.transformDirection(e),this.setXYZ(t,bn.x,bn.y,bn.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=this._denormalize(i)),i}setComponent(e,t,i){return this.normalized&&(i=this._normalize(i)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,s){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i),s=this._normalize(s)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this}setXYZW(e,t,i,s,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i),s=this._normalize(s),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):cg(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):hg(e,this.array)}};var _l=class extends Vt{constructor(e,t,i){super(new Uint16Array(e),t,i)}};var bl=class extends Vt{constructor(e,t,i){super(new Uint32Array(e),t,i)}};var Oe=class extends Vt{constructor(e,t,i){super(new Float32Array(e),t,i)}},nv=new xi,ol=new D,hd=new D,hs=class{constructor(e=new D,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let i=this.center;t!==void 0?i.copy(t):nv.setFromPoints(e).getCenter(i);let s=0;for(let r=0,o=e.length;r<o;r++)s=Math.max(s,i.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;ol.subVectors(e,this.center);let t=ol.lengthSq();if(t>this.radius*this.radius){let i=Math.sqrt(t),s=(i-this.radius)*.5;this.center.addScaledVector(ol,s/i),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(hd.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(ol.copy(e.center).add(hd)),this.expandByPoint(ol.copy(e.center).sub(hd))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},iv=0,Wi=new _t,ud=new Hn,Jo=new D,Fi=new xi,al=new xi,Bn=new D,Mt=class n extends bs{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:iv++}),this.uuid=yo(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Ry(e)?bl:_l)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new ut().getNormalMatrix(e);i.applyNormalMatrix(r),i.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return Wi.makeRotationFromQuaternion(e),this.applyMatrix4(Wi),this}rotateX(e){return Wi.makeRotationX(e),this.applyMatrix4(Wi),this}rotateY(e){return Wi.makeRotationY(e),this.applyMatrix4(Wi),this}rotateZ(e){return Wi.makeRotationZ(e),this.applyMatrix4(Wi),this}translate(e,t,i){return Wi.makeTranslation(e,t,i),this.applyMatrix4(Wi),this}scale(e,t,i){return Wi.makeScale(e,t,i),this.applyMatrix4(Wi),this}lookAt(e){return ud.lookAt(e),ud.updateMatrix(),this.applyMatrix4(ud.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Jo).negate(),this.translate(Jo.x,Jo.y,Jo.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let i=[];for(let s=0,r=e.length;s<r;s++){let o=e[s];i.push(o.x,o.y,o.z||0)}this.setAttribute("position",new Oe(i,3))}else{let i=Math.min(e.length,t.count);for(let s=0;s<i;s++){let r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&lt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new xi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){ht("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new D(-1/0,-1/0,-1/0),new D(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,s=t.length;i<s;i++){let r=t[i];Fi.setFromBufferAttribute(r),this.morphTargetsRelative?(Bn.addVectors(this.boundingBox.min,Fi.min),this.boundingBox.expandByPoint(Bn),Bn.addVectors(this.boundingBox.max,Fi.max),this.boundingBox.expandByPoint(Bn)):(this.boundingBox.expandByPoint(Fi.min),this.boundingBox.expandByPoint(Fi.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&ht('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new hs);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){ht("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new D,1/0);return}if(e){let i=this.boundingSphere.center;if(Fi.setFromBufferAttribute(e),t)for(let r=0,o=t.length;r<o;r++){let a=t[r];al.setFromBufferAttribute(a),this.morphTargetsRelative?(Bn.addVectors(Fi.min,al.min),Fi.expandByPoint(Bn),Bn.addVectors(Fi.max,al.max),Fi.expandByPoint(Bn)):(Fi.expandByPoint(al.min),Fi.expandByPoint(al.max))}Fi.getCenter(i);let s=0;for(let r=0,o=e.count;r<o;r++)Bn.fromBufferAttribute(e,r),s=Math.max(s,i.distanceToSquared(Bn));if(t)for(let r=0,o=t.length;r<o;r++){let a=t[r],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Bn.fromBufferAttribute(a,c),l&&(Jo.fromBufferAttribute(e,c),Bn.add(Jo)),s=Math.max(s,i.distanceToSquared(Bn))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&ht('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){ht("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=t.position,s=t.normal,r=t.uv,o=this.getAttribute("tangent");(o===void 0||o.count!==i.count)&&(o=new Vt(new Float32Array(4*i.count),4),this.setAttribute("tangent",o));let a=[],l=[],c=new Uint8Array(i.count);for(let E=0;E<i.count;E++)a[E]=new D,l[E]=new D;let h=new D,u=new D,f=new D,d=new ae,p=new ae,x=new ae,m=new D,g=new D;function _(E,C,L){c[E]=c[C]=c[L]=1,h.fromBufferAttribute(i,E),u.fromBufferAttribute(i,C),f.fromBufferAttribute(i,L),d.fromBufferAttribute(r,E),p.fromBufferAttribute(r,C),x.fromBufferAttribute(r,L),u.sub(h),f.sub(h),p.sub(d),x.sub(d);let T=1/(p.x*x.y-x.x*p.y);isFinite(T)&&(m.copy(u).multiplyScalar(x.y).addScaledVector(f,-p.y).multiplyScalar(T),g.copy(f).multiplyScalar(p.x).addScaledVector(u,-x.x).multiplyScalar(T),a[E].add(m),a[C].add(m),a[L].add(m),l[E].add(g),l[C].add(g),l[L].add(g))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let E=0,C=v.length;E<C;++E){let L=v[E],T=L.start,R=L.count;for(let P=T,F=T+R;P<F;P+=3)_(e.getX(P+0),e.getX(P+1),e.getX(P+2))}let y=new D,S=new D,M=new D,b=new D;function w(E){M.fromBufferAttribute(s,E),b.copy(M);let C=a[E];y.copy(C),y.sub(M.multiplyScalar(M.dot(C))).normalize(),S.crossVectors(b,C);let T=S.dot(l[E])<0?-1:1;o.setXYZW(E,y.x,y.y,y.z,T)}for(let E=0,C=i.count;E<C;++E)c[E]&&w(E);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==t.count)i=new Vt(new Float32Array(t.count*3),3),this.setAttribute("normal",i);else for(let f=0,d=i.count;f<d;f++)i.setXYZ(f,0,0,0);let s=new D,r=new D,o=new D,a=new D,l=new D,c=new D,h=new D,u=new D;if(e)for(let f=0,d=e.count;f<d;f+=3){let p=e.getX(f+0),x=e.getX(f+1),m=e.getX(f+2);s.fromBufferAttribute(t,p),r.fromBufferAttribute(t,x),o.fromBufferAttribute(t,m),h.subVectors(o,r),u.subVectors(s,r),h.cross(u),a.fromBufferAttribute(i,p),l.fromBufferAttribute(i,x),c.fromBufferAttribute(i,m),a.add(h),l.add(h),c.add(h),i.setXYZ(p,a.x,a.y,a.z),i.setXYZ(x,l.x,l.y,l.z),i.setXYZ(m,c.x,c.y,c.z)}else for(let f=0,d=t.count;f<d;f+=3)s.fromBufferAttribute(t,f+0),r.fromBufferAttribute(t,f+1),o.fromBufferAttribute(t,f+2),h.subVectors(o,r),u.subVectors(s,r),h.cross(u),i.setXYZ(f+0,h.x,h.y,h.z),i.setXYZ(f+1,h.x,h.y,h.z),i.setXYZ(f+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)Bn.fromBufferAttribute(e,t),Bn.normalize(),e.setXYZ(t,Bn.x,Bn.y,Bn.z)}toNonIndexed(){function e(a,l){let c=a.array,h=a.itemSize,u=a.normalized,f=new c.constructor(l.length*h),d=0,p=0;for(let x=0,m=l.length;x<m;x++){a.isInterleavedBufferAttribute?d=l[x]*a.data.stride+a.offset:d=l[x]*h;for(let g=0;g<h;g++)f[p++]=c[d++]}return new Vt(f,h,u)}if(this.index===null)return lt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new n,i=this.index.array,s=this.attributes;for(let a in s){let l=s[a],c=e(l,i);t.setAttribute(a,c)}let r=this.morphAttributes;for(let a in r){let l=[],c=r[a];for(let h=0,u=c.length;h<u;h++){let f=c[h],d=e(f,i);l.push(d)}t.morphAttributes[a]=l}t.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,l=o.length;a<l;a++){let c=o[a];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let i=this.attributes;for(let l in i){let c=i[l];e.data.attributes[l]=c.toJSON(e.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,f=c.length;u<f;u++){let d=c[u];h.push(d.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere=a.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone());let s=e.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(t))}let r=e.morphAttributes;for(let c in r){let h=[],u=r[c];for(let f=0,d=u.length;f<d;f++)h.push(u[f].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let c=0,h=o.length;c<h;c++){let u=o[c];this.addGroup(u.start,u.count,u.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var fd=new D,sv=new D,rv=new ut,Ui=class{constructor(e=new D(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,s){return this.normal.set(e,t,i),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){let s=fd.subVectors(i,t).cross(sv.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,i=!0){let s=e.delta(fd),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let o=-(e.start.dot(this.normal)+this.constant)/r;return i===!0&&(o<0||o>1)?null:t.copy(e.start).addScaledVector(s,o)}intersectsLine(e){let t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let i=t||rv.getNormalMatrix(e),s=this.coplanarPoint(fd).applyMatrix4(e),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},ov=0,Ws=class extends bs{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:ov++}),this.uuid=yo(),this.name="",this.type="Material",this.blending=Ma,this.side=Rr,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Fd,this.blendDst=Js,this.blendEquation=Zs,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new ye(0,0,0),this.blendAlpha=0,this.depthFunc=ia,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Qm,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=yh,this.stencilZFail=yh,this.stencilZPass=yh,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let i=e[t];if(i===void 0){lt(`Material: parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){lt(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector2&&i&&i.isVector2||s&&s.isEuler&&i&&i.isEuler||s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){let o=[];for(let a in r){let l=r[a];delete l.metadata,o.push(l)}return o}if(t){let r=s(e.textures),o=s(e.images);r.length>0&&(i.textures=r),o.length>0&&(i.images=o)}return i}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new ye().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(i=>new Ui().fromJSON(i))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let i=e.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new ae().fromArray(i)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new ae().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,i=null;if(t!==null){let s=t.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=t[r].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var ks=new D,dd=new D,Kc=new D,eh=new D,ha=class{constructor(e=new D,t=new D(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ks)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=ks.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(ks.copy(this.origin).addScaledVector(this.direction,t),ks.distanceToSquared(e))}distanceSqToSegment(e,t,i,s){dd.copy(e).add(t).multiplyScalar(.5),Kc.copy(t).sub(e).normalize(),eh.copy(this.origin).sub(dd);let r=e.distanceTo(t)*.5,o=-this.direction.dot(Kc),a=eh.dot(this.direction),l=-eh.dot(Kc),c=eh.lengthSq(),h=Math.abs(1-o*o),u,f,d,p;if(h>0)if(u=o*l-a,f=o*a-l,p=r*h,u>=0)if(f>=-p)if(f<=p){let x=1/h;u*=x,f*=x,d=u*(u+o*f+2*a)+f*(o*u+f+2*l)+c}else f=r,u=Math.max(0,-(o*f+a)),d=-u*u+f*(f+2*l)+c;else f=-r,u=Math.max(0,-(o*f+a)),d=-u*u+f*(f+2*l)+c;else f<=-p?(u=Math.max(0,-(-o*r+a)),f=u>0?-r:Math.min(Math.max(-r,-l),r),d=-u*u+f*(f+2*l)+c):f<=p?(u=0,f=Math.min(Math.max(-r,-l),r),d=f*(f+2*l)+c):(u=Math.max(0,-(o*r+a)),f=u>0?r:Math.min(Math.max(-r,-l),r),d=-u*u+f*(f+2*l)+c);else f=o>0?-r:r,u=Math.max(0,-(o*f+a)),d=-u*u+f*(f+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(dd).addScaledVector(Kc,f),d}intersectSphere(e,t){if(e.radius<0)return null;ks.subVectors(e.center,this.origin);let i=ks.dot(this.direction),s=ks.dot(ks)-i*i,r=e.radius*e.radius;if(s>r)return null;let o=Math.sqrt(r-s),a=i-o,l=i+o;return l<0?null:a<0?this.at(l,t):this.at(a,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){let i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,s,r,o,a,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,f=this.origin;return c>=0?(i=(e.min.x-f.x)*c,s=(e.max.x-f.x)*c):(i=(e.max.x-f.x)*c,s=(e.min.x-f.x)*c),h>=0?(r=(e.min.y-f.y)*h,o=(e.max.y-f.y)*h):(r=(e.max.y-f.y)*h,o=(e.min.y-f.y)*h),i>o||r>s||((r>i||isNaN(i))&&(i=r),(o<s||isNaN(s))&&(s=o),u>=0?(a=(e.min.z-f.z)*u,l=(e.max.z-f.z)*u):(a=(e.max.z-f.z)*u,l=(e.min.z-f.z)*u),i>l||a>s)||((a>i||i!==i)&&(i=a),(l<s||s!==s)&&(s=l),s<0)?null:this.at(i>=0?i:s,t)}intersectsBox(e){return this.intersectBox(e,ks)!==null}intersectTriangle(e,t,i,s,r){let o=this.origin,a=this.direction,l=a.x,c=a.y,h=a.z,u=e.x-o.x,f=e.y-o.y,d=e.z-o.z,p=t.x-o.x,x=t.y-o.y,m=t.z-o.z,g=i.x-o.x,_=i.y-o.y,v=i.z-o.z,y=Math.abs(l),S=Math.abs(c),M=Math.abs(h),b,w,E,C,L,T,R,P,F,H,B,Q;if(y>=S&&y>=M?(E=l,T=u,F=p,Q=g,l>=0?(b=c,w=h,C=f,L=d,R=x,P=m,H=_,B=v):(b=h,w=c,C=d,L=f,R=m,P=x,H=v,B=_)):S>=M?(E=c,T=f,F=x,Q=_,c>=0?(b=h,w=l,C=d,L=u,R=m,P=p,H=v,B=g):(b=l,w=h,C=u,L=d,R=p,P=m,H=g,B=v)):(E=h,T=d,F=m,Q=v,h>=0?(b=l,w=c,C=u,L=f,R=p,P=x,H=g,B=_):(b=c,w=l,C=f,L=u,R=x,P=p,H=_,B=g)),E===0)return null;let Z=b/E,ee=w/E,re=1/E,ve=C-Z*T,Ne=L-ee*T,K=R-Z*F,_e=P-ee*F,He=H-Z*Q,Je=B-ee*Q,de=He*_e-Je*K,qe=ve*Je-Ne*He,Xt=K*Ne-_e*ve;if(s){if(de<0||qe<0||Xt<0)return null}else if((de<0||qe<0||Xt<0)&&(de>0||qe>0||Xt>0))return null;let et=de+qe+Xt;if(et===0)return null;let pt=re*(de*T+qe*F+Xt*Q);return(et>0?pt<0:pt>0)?null:this.at(pt/et,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Zt=class extends Ws{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new ye(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Oi,this.combine=Ud,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},sm=new _t,eo=new ha,th=new hs,rm=new D,nh=new D,ih=new D,sh=new D,pd=new D,rh=new D,om=new D,oh=new D,Dt=class extends Hn{constructor(e=new Mt,t=new Zt){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){let a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){let i=this.geometry,s=i.attributes.position,r=i.morphAttributes.position,o=i.morphTargetsRelative;t.fromBufferAttribute(s,e);let a=this.morphTargetInfluences;if(r&&a){rh.set(0,0,0);for(let l=0,c=r.length;l<c;l++){let h=a[l],u=r[l];h!==0&&(pd.fromBufferAttribute(u,e),o?rh.addScaledVector(pd,h):rh.addScaledVector(pd.sub(t),h))}t.add(rh)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),th.copy(i.boundingSphere),th.applyMatrix4(r),eo.copy(e.ray).recast(e.near),!(th.containsPoint(eo.origin)===!1&&(eo.intersectSphere(th,rm)===null||eo.origin.distanceToSquared(rm)>(e.far-e.near)**2))&&(sm.copy(r).invert(),eo.copy(e.ray).applyMatrix4(sm),!(i.boundingBox!==null&&eo.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,t,eo)))}_computeIntersections(e,t,i){let s,r=this.geometry,o=this.material,a=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,f=r.groups,d=r.drawRange;if(a!==null)if(Array.isArray(o))for(let p=0,x=f.length;p<x;p++){let m=f[p],g=o[m.materialIndex],_=Math.max(m.start,d.start),v=Math.min(a.count,Math.min(m.start+m.count,d.start+d.count));for(let y=_,S=v;y<S;y+=3){let M=a.getX(y),b=a.getX(y+1),w=a.getX(y+2);s=ah(this,g,e,i,c,h,u,M,b,w),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{let p=Math.max(0,d.start),x=Math.min(a.count,d.start+d.count);for(let m=p,g=x;m<g;m+=3){let _=a.getX(m),v=a.getX(m+1),y=a.getX(m+2);s=ah(this,o,e,i,c,h,u,_,v,y),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(o))for(let p=0,x=f.length;p<x;p++){let m=f[p],g=o[m.materialIndex],_=Math.max(m.start,d.start),v=Math.min(l.count,Math.min(m.start+m.count,d.start+d.count));for(let y=_,S=v;y<S;y+=3){let M=y,b=y+1,w=y+2;s=ah(this,g,e,i,c,h,u,M,b,w),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{let p=Math.max(0,d.start),x=Math.min(l.count,d.start+d.count);for(let m=p,g=x;m<g;m+=3){let _=m,v=m+1,y=m+2;s=ah(this,o,e,i,c,h,u,_,v,y),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}}};function av(n,e,t,i,s,r,o,a){let l;if(e.side===Pn?l=i.intersectTriangle(o,r,s,!0,a):l=i.intersectTriangle(s,r,o,e.side===Rr,a),l===null)return null;oh.copy(a),oh.applyMatrix4(n.matrixWorld);let c=t.ray.origin.distanceTo(oh);return c<t.near||c>t.far?null:{distance:c,point:oh.clone(),object:n}}function ah(n,e,t,i,s,r,o,a,l,c){n.getVertexPosition(a,nh),n.getVertexPosition(l,ih),n.getVertexPosition(c,sh);let h=av(n,e,t,i,nh,ih,sh,om);if(h){let u=new D;_r.getBarycoord(om,nh,ih,sh,u),s&&(h.uv=_r.getInterpolatedAttribute(s,a,l,c,u,new ae)),r&&(h.uv1=_r.getInterpolatedAttribute(r,a,l,c,u,new ae)),o&&(h.normal=_r.getInterpolatedAttribute(o,a,l,c,u,new D),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let f={a,b:l,c,normal:new D,materialIndex:0};_r.getNormal(nh,ih,sh,f.normal),h.face=f,h.barycoord=u}return h}var Ml=class extends si{constructor(e=null,t=1,i=1,s,r,o,a,l,c=Mn,h=Mn,u,f){super(null,o,a,l,c,h,s,r,u,f),this.isDataTexture=!0,this.image={data:e,width:t,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var ua=class extends Vt{constructor(e,t,i,s=1){super(e,t,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},jo=new _t,am=new _t,lh=[],lm=new xi,lv=new _t,ll=new Dt,cl=new hs,ro=class extends Dt{constructor(e,t,i){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new ua(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,lv)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new xi),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,jo),lm.copy(e.boundingBox).applyMatrix4(jo),this.boundingBox.union(lm)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new hs),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,jo),cl.copy(e.boundingSphere).applyMatrix4(jo),this.boundingSphere.union(cl)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture!==null?e.morphTexture.clone():null,this.instanceColor=e.instanceColor!==null?e.instanceColor.clone():null,this.count=e.count,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let i=t.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,o=e*r+1;for(let a=0;a<i.length;a++)i[a]=s[o+a]}raycast(e,t){let i=this.matrixWorld,s=this.count;if(ll.geometry=this.geometry,ll.material=this.material,ll.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),cl.copy(this.boundingSphere),cl.applyMatrix4(i),e.ray.intersectsSphere(cl)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,jo),am.multiplyMatrices(i,jo),ll.matrixWorld=am,ll.raycast(e,lh);for(let o=0,a=lh.length;o<a;o++){let l=lh[o];l.instanceId=r,l.object=this,t.push(l)}lh.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new ua(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let i=t.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new Ml(new Float32Array(s*this.count),s,this.count,ru,Yi));let r=this.morphTexture.source.data.data,o=0;for(let c=0;c<i.length;c++)o+=i[c];let a=this.geometry.morphTargetsRelative?1:1-o,l=s*e;return r[l]=a,r.set(i,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},to=new hs,cv=new ae(.5,.5),ch=new D,br=class{constructor(e=new Ui,t=new Ui,i=new Ui,s=new Ui,r=new Ui,o=new Ui){this.planes=[e,t,i,s,r,o]}set(e,t,i,s,r,o){let a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(i),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(e){let t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=Xi,i=!1){let s=this.planes,r=e.elements,o=r[0],a=r[1],l=r[2],c=r[3],h=r[4],u=r[5],f=r[6],d=r[7],p=r[8],x=r[9],m=r[10],g=r[11],_=r[12],v=r[13],y=r[14],S=r[15];if(s[0].setComponents(c-o,d-h,g-p,S-_).normalize(),s[1].setComponents(c+o,d+h,g+p,S+_).normalize(),s[2].setComponents(c+a,d+u,g+x,S+v).normalize(),s[3].setComponents(c-a,d-u,g-x,S-v).normalize(),i)s[4].setComponents(l,f,m,y).normalize(),s[5].setComponents(c-l,d-f,g-m,S-y).normalize();else if(s[4].setComponents(c-l,d-f,g-m,S-y).normalize(),t===Xi)s[5].setComponents(c+l,d+f,g+m,S+y).normalize();else if(t===sa)s[5].setComponents(l,f,m,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),to.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),to.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(to)}intersectsSprite(e){to.center.set(0,0,0);let t=cv.distanceTo(e.center);return to.radius=.7071067811865476+t,to.applyMatrix4(e.matrixWorld),this.intersectsSphere(to)}intersectsSphere(e){let t=this.planes,i=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(e){let t=this.planes;for(let i=0;i<6;i++){let s=t[i];if(ch.x=s.normal.x>0?e.max.x:e.min.x,ch.y=s.normal.y>0?e.max.y:e.min.y,ch.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(ch)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},cm=new _t,Lh=class n{constructor(){this.coordinateSystem=Xi,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,i=this._frustums;for(let s=0;s<t.length;s++){let r=t[s];cm.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[s]===void 0&&(i[s]=new br),i[s].setFromProjectionMatrix(cm,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,i=e._frustums;for(let s=0;s<e._count;s++)t[s]===void 0&&(t[s]=new br),t[s].copy(i[s]);return this._count=e._count,this}clone(){return new n().copy(this)}};var fa=class extends Ws{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new ye(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},hm=new _t,wd=new ha,hh=new hs,uh=new D,oo=class extends Hn{constructor(e=new Mt,t=new fa){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let i=this.geometry,s=this.matrixWorld,r=e.params.Points.threshold,o=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),hh.copy(i.boundingSphere),hh.applyMatrix4(s),hh.radius+=r,e.ray.intersectsSphere(hh)===!1)return;hm.copy(s).invert(),wd.copy(e.ray).applyMatrix4(hm);let a=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=i.index,u=i.attributes.position;if(c!==null){let f=Math.max(0,o.start),d=Math.min(c.count,o.start+o.count);for(let p=f,x=d;p<x;p++){let m=c.getX(p);uh.fromBufferAttribute(u,m),um(uh,m,l,s,e,t,this)}}else{let f=Math.max(0,o.start),d=Math.min(u.count,o.start+o.count);for(let p=f,x=d;p<x;p++)uh.fromBufferAttribute(u,p),um(uh,p,l,s,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){let a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}};function um(n,e,t,i,s,r,o){let a=wd.distanceSqToPoint(n);if(a<t){let l=new D;wd.closestPointToPoint(n,l),l.applyMatrix4(i);let c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(a),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}var wl=class extends si{constructor(e=[],t=go,i,s,r,o,a,l,c,h){super(e,t,i,s,r,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Mr=class extends si{constructor(e,t,i,s,r,o,a,l,c){super(e,t,i,s,r,o,a,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var Xs=class extends si{constructor(e,t,i=us,s,r,o,a=Mn,l=Mn,c,h=Vs,u=1){if(h!==Vs&&h!==Qs)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let f={width:e,height:t,depth:u};super(f,s,r,o,a,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new aa(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Sl=class extends Xs{constructor(e,t=us,i=go,s,r,o=Mn,a=Mn,l,c=Vs){let h={width:e,height:e,depth:1},u=[h,h,h,h,h,h];super(e,e,t,i,s,r,o,a,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},El=class extends si{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},qi=class n extends Mt{constructor(e=1,t=1,i=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:s,heightSegments:r,depthSegments:o};let a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);let l=[],c=[],h=[],u=[],f=0,d=0;p("z","y","x",-1,-1,i,t,e,o,r,0),p("z","y","x",1,-1,i,t,-e,o,r,1),p("x","z","y",1,1,e,i,t,s,o,2),p("x","z","y",1,-1,e,i,-t,s,o,3),p("x","y","z",1,-1,e,t,i,s,r,4),p("x","y","z",-1,-1,e,t,-i,s,r,5),this.setIndex(l),this.setAttribute("position",new Oe(c,3)),this.setAttribute("normal",new Oe(h,3)),this.setAttribute("uv",new Oe(u,2));function p(x,m,g,_,v,y,S,M,b,w,E){let C=y/b,L=S/w,T=y/2,R=S/2,P=M/2,F=b+1,H=w+1,B=0,Q=0,Z=new D;for(let ee=0;ee<H;ee++){let re=ee*L-R;for(let ve=0;ve<F;ve++){let Ne=ve*C-T;Z[x]=Ne*_,Z[m]=re*v,Z[g]=P,c.push(Z.x,Z.y,Z.z),Z[x]=0,Z[m]=0,Z[g]=M>0?1:-1,h.push(Z.x,Z.y,Z.z),u.push(ve/b),u.push(1-ee/w),B+=1}}for(let ee=0;ee<w;ee++)for(let re=0;re<b;re++){let ve=f+re+F*ee,Ne=f+re+F*(ee+1),K=f+(re+1)+F*(ee+1),_e=f+(re+1)+F*ee;l.push(ve,Ne,_e),l.push(Ne,K,_e),Q+=6}a.addGroup(d,Q,E),d+=Q,f+=B}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}},ao=class n extends Mt{constructor(e=1,t=1,i=4,s=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:i,radialSegments:s,heightSegments:r},t=Math.max(0,t),i=Math.max(1,Math.floor(i)),s=Math.max(3,Math.floor(s)),r=Math.max(1,Math.floor(r));let o=[],a=[],l=[],c=[],h=t/2,u=Math.PI/2*e,f=t,d=2*u+f,p=i*2+r,x=s+1,m=new D,g=new D;for(let _=0;_<=p;_++){let v=0,y=0,S=0,M=0;if(_<=i){let E=_/i,C=E*Math.PI/2;y=-h-e*Math.cos(C),S=e*Math.sin(C),M=-e*Math.cos(C),v=E*u}else if(_<=i+r){let E=(_-i)/r;y=-h+E*t,S=e,M=0,v=u+E*f}else{let E=(_-i-r)/i,C=E*Math.PI/2;y=h+e*Math.sin(C),S=e*Math.cos(C),M=e*Math.sin(C),v=u+f+E*u}let b=Math.max(0,Math.min(1,v/d)),w=0;_===0?w=.5/s:_===p&&(w=-.5/s);for(let E=0;E<=s;E++){let C=E/s,L=C*Math.PI*2,T=Math.sin(L),R=Math.cos(L);g.x=-S*R,g.y=y,g.z=S*T,a.push(g.x,g.y,g.z),m.set(-S*R,M,S*T),m.normalize(),l.push(m.x,m.y,m.z),c.push(C+w,b)}if(_>0){let E=(_-1)*x;for(let C=0;C<s;C++){let L=E+C,T=E+C+1,R=_*x+C,P=_*x+C+1;o.push(L,T,R),o.push(T,P,R)}}}this.setIndex(o),this.setAttribute("position",new Oe(a,3)),this.setAttribute("normal",new Oe(l,3)),this.setAttribute("uv",new Oe(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}},Ms=class n extends Mt{constructor(e=1,t=32,i=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:i,thetaLength:s},t=Math.max(3,t);let r=[],o=[],a=[],l=[],c=new D,h=new ae;o.push(0,0,0),a.push(0,0,1),l.push(.5,.5);for(let u=0,f=3;u<=t;u++,f+=3){let d=i+u/t*s;c.x=e*Math.cos(d),c.y=e*Math.sin(d),o.push(c.x,c.y,c.z),a.push(0,0,1),h.x=(o[f]/e+1)/2,h.y=(o[f+1]/e+1)/2,l.push(h.x,h.y)}for(let u=1;u<=t;u++)r.push(u,u+1,0);this.setIndex(r),this.setAttribute("position",new Oe(o,3)),this.setAttribute("normal",new Oe(a,3)),this.setAttribute("uv",new Oe(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.segments,e.thetaStart,e.thetaLength)}},Ei=class n extends Mt{constructor(e=1,t=1,i=1,s=32,r=1,o=!1,a=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:s,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],u=[],f=[],d=[],p=0,x=[],m=i/2,g=0;_(),o===!1&&(e>0&&v(!0),t>0&&v(!1)),this.setIndex(h),this.setAttribute("position",new Oe(u,3)),this.setAttribute("normal",new Oe(f,3)),this.setAttribute("uv",new Oe(d,2));function _(){let y=new D,S=new D,M=0,b=(t-e)/i;for(let w=0;w<=r;w++){let E=[],C=w/r,L=C*(t-e)+e;for(let T=0;T<=s;T++){let R=T/s,P=R*l+a,F=Math.sin(P),H=Math.cos(P);S.x=L*F,S.y=-C*i+m,S.z=L*H,u.push(S.x,S.y,S.z),y.set(F,b,H).normalize(),f.push(y.x,y.y,y.z),d.push(R,1-C),E.push(p++)}x.push(E)}for(let w=0;w<s;w++)for(let E=0;E<r;E++){let C=x[E][w],L=x[E+1][w],T=x[E+1][w+1],R=x[E][w+1];(e>0||E!==0)&&(h.push(C,L,R),M+=3),(t>0||E!==r-1)&&(h.push(L,T,R),M+=3)}c.addGroup(g,M,0),g+=M}function v(y){let S=p,M=new ae,b=new D,w=0,E=y===!0?e:t,C=y===!0?1:-1;for(let T=1;T<=s;T++)u.push(0,m*C,0),f.push(0,C,0),d.push(.5,.5),p++;let L=p;for(let T=0;T<=s;T++){let P=T/s*l+a,F=Math.cos(P),H=Math.sin(P);b.x=E*H,b.y=m*C,b.z=E*F,u.push(b.x,b.y,b.z),f.push(0,C,0),M.x=F*.5+.5,M.y=H*.5*C+.5,d.push(M.x,M.y),p++}for(let T=0;T<s;T++){let R=S+T,P=L+T;y===!0?h.push(P,P+1,R):h.push(P+1,P,R),w+=3}c.addGroup(g,w,y===!0?1:2),g+=w}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Tl=class n extends Ei{constructor(e=1,t=1,i=32,s=1,r=!1,o=0,a=Math.PI*2){super(0,e,t,i,s,r,o,a),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:i,heightSegments:s,openEnded:r,thetaStart:o,thetaLength:a}}static fromJSON(e){return new n(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Dh=class n extends Mt{constructor(e=[],t=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:s};let r=[],o=[];a(s),c(i),h(),this.setAttribute("position",new Oe(r,3)),this.setAttribute("normal",new Oe(r.slice(),3)),this.setAttribute("uv",new Oe(o,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function a(_){let v=new D,y=new D,S=new D;for(let M=0;M<t.length;M+=3)d(t[M+0],v),d(t[M+1],y),d(t[M+2],S),l(v,y,S,_)}function l(_,v,y,S){let M=S+1,b=[];for(let w=0;w<=M;w++){b[w]=[];let E=_.clone().lerp(y,w/M),C=v.clone().lerp(y,w/M),L=M-w;for(let T=0;T<=L;T++)T===0&&w===M?b[w][T]=E:b[w][T]=E.clone().lerp(C,T/L)}for(let w=0;w<M;w++)for(let E=0;E<2*(M-w)-1;E++){let C=Math.floor(E/2);E%2===0?(f(b[w][C+1]),f(b[w+1][C]),f(b[w][C])):(f(b[w][C+1]),f(b[w+1][C+1]),f(b[w+1][C]))}}function c(_){let v=new D;for(let y=0;y<r.length;y+=3)v.x=r[y+0],v.y=r[y+1],v.z=r[y+2],v.normalize().multiplyScalar(_),r[y+0]=v.x,r[y+1]=v.y,r[y+2]=v.z}function h(){let _=new D;for(let v=0;v<r.length;v+=3){_.x=r[v+0],_.y=r[v+1],_.z=r[v+2];let y=m(_)/2/Math.PI+.5,S=g(_)/Math.PI+.5;o.push(y,1-S)}p(),u()}function u(){for(let _=0;_<o.length;_+=6){let v=o[_+0],y=o[_+2],S=o[_+4],M=Math.max(v,y,S),b=Math.min(v,y,S);M>.9&&b<.1&&(v<.2&&(o[_+0]+=1),y<.2&&(o[_+2]+=1),S<.2&&(o[_+4]+=1))}}function f(_){r.push(_.x,_.y,_.z)}function d(_,v){let y=_*3;v.x=e[y+0],v.y=e[y+1],v.z=e[y+2]}function p(){let _=new D,v=new D,y=new D,S=new D,M=new ae,b=new ae,w=new ae;for(let E=0,C=0;E<r.length;E+=9,C+=6){_.set(r[E+0],r[E+1],r[E+2]),v.set(r[E+3],r[E+4],r[E+5]),y.set(r[E+6],r[E+7],r[E+8]),M.set(o[C+0],o[C+1]),b.set(o[C+2],o[C+3]),w.set(o[C+4],o[C+5]),S.copy(_).add(v).add(y).divideScalar(3);let L=m(S);x(M,C+0,_,L),x(b,C+2,v,L),x(w,C+4,y,L)}}function x(_,v,y,S){S<0&&_.x===1&&(o[v]=_.x-1),y.x===0&&y.z===0&&(o[v]=S/2/Math.PI+.5)}function m(_){return Math.atan2(_.z,-_.x)}function g(_){return Math.atan2(-_.y,Math.sqrt(_.x*_.x+_.z*_.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.vertices,e.indices,e.radius,e.detail)}};var ri=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){lt("Curve: .getPoint() not implemented.")}getPointAt(e,t){let i=this.getUtoTmapping(e);return this.getPoint(i,t)}getPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return t}getSpacedPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPointAt(i/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],i,s=this.getPoint(0),r=0;t.push(0);for(let o=1;o<=e;o++)i=this.getPoint(o/e),r+=i.distanceTo(s),t.push(r),s=i;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let i=this.getLengths(),s=0,r=i.length,o;t?o=t:o=e*i[r-1];let a=0,l=r-1,c;for(;a<=l;)if(s=Math.floor(a+(l-a)/2),c=i[s]-o,c<0)a=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,i[s]===o)return s/(r-1);let h=i[s],f=i[s+1]-h,d=(o-h)/f;return(s+d)/(r-1)}getTangent(e,t){let s=e-1e-4,r=e+1e-4;s<0&&(s=0),r>1&&(r=1);let o=this.getPoint(s),a=this.getPoint(r),l=t||(o.isVector2?new ae:new D);return l.copy(a).sub(o).normalize(),l}getTangentAt(e,t){let i=this.getUtoTmapping(e);return this.getTangent(i,t)}computeFrenetFrames(e,t=!1){let i=new D,s=[],r=[],o=[],a=new D,l=new _t;for(let d=0;d<=e;d++){let p=d/e;s[d]=this.getTangentAt(p,new D)}r[0]=new D,o[0]=new D;let c=Number.MAX_VALUE,h=Math.abs(s[0].x),u=Math.abs(s[0].y),f=Math.abs(s[0].z);h<=c&&(c=h,i.set(1,0,0)),u<=c&&(c=u,i.set(0,1,0)),f<=c&&i.set(0,0,1),a.crossVectors(s[0],i).normalize(),r[0].crossVectors(s[0],a),o[0].crossVectors(s[0],r[0]);for(let d=1;d<=e;d++){if(r[d]=r[d-1].clone(),o[d]=o[d-1].clone(),a.crossVectors(s[d-1],s[d]),a.length()>Number.EPSILON){a.normalize();let p=Math.acos(Et(s[d-1].dot(s[d]),-1,1));r[d].applyMatrix4(l.makeRotationAxis(a,p))}o[d].crossVectors(s[d],r[d])}if(t===!0){let d=Math.acos(Et(r[0].dot(r[e]),-1,1));d/=e,s[0].dot(a.crossVectors(r[0],r[e]))>0&&(d=-d);for(let p=1;p<=e;p++)r[p].applyMatrix4(l.makeRotationAxis(s[p],d*p)),o[p].crossVectors(s[p],r[p])}return{tangents:s,normals:r,binormals:o}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}},da=class extends ri{constructor(e=0,t=0,i=1,s=1,r=0,o=Math.PI*2,a=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=i,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=o,this.aClockwise=a,this.aRotation=l}getPoint(e,t=new ae){let i=t,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,o=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(o?r=0:r=s),this.aClockwise===!0&&!o&&(r===s?r=-s:r=r-s);let a=this.aStartAngle+e*r,l=this.aX+this.xRadius*Math.cos(a),c=this.aY+this.yRadius*Math.sin(a);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),f=l-this.aX,d=c-this.aY;l=f*h-d*u+this.aX,c=f*u+d*h+this.aY}return i.set(l,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},Nh=class extends da{constructor(e,t,i,s,r,o){super(e,t,i,i,s,r,o),this.isArcCurve=!0,this.type="ArcCurve"}};function Kd(){let n=0,e=0,t=0,i=0;function s(r,o,a,l){n=r,e=a,t=-3*r+3*o-2*a-l,i=2*r-2*o+a+l}return{initCatmullRom:function(r,o,a,l,c){s(o,a,c*(a-r),c*(l-o))},initNonuniformCatmullRom:function(r,o,a,l,c,h,u){let f=(o-r)/c-(a-r)/(c+h)+(a-o)/h,d=(a-o)/h-(l-o)/(h+u)+(l-a)/u;f*=h,d*=h,s(o,a,f,d)},calc:function(r){let o=r*r,a=o*r;return n+e*r+t*o+i*a}}}var fm=new D,dm=new D,md=new Kd,gd=new Kd,xd=new Kd,Ti=class extends ri{constructor(e=[],t=!1,i="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=i,this.tension=s}getPoint(e,t=new D){let i=t,s=this.points,r=s.length,o=(r-(this.closed?0:1))*e,a=Math.floor(o),l=o-a;this.closed?a+=a>0?0:(Math.floor(Math.abs(a)/r)+1)*r:l===0&&a===r-1&&(a=r-2,l=1);let c,h;this.closed||a>0?c=s[(a-1)%r]:(dm.subVectors(s[0],s[1]).add(s[0]),c=dm);let u=s[a%r],f=s[(a+1)%r];if(this.closed||a+2<r?h=s[(a+2)%r]:(fm.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=fm),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,p=Math.pow(c.distanceToSquared(u),d),x=Math.pow(u.distanceToSquared(f),d),m=Math.pow(f.distanceToSquared(h),d);x<1e-4&&(x=1),p<1e-4&&(p=x),m<1e-4&&(m=x),md.initNonuniformCatmullRom(c.x,u.x,f.x,h.x,p,x,m),gd.initNonuniformCatmullRom(c.y,u.y,f.y,h.y,p,x,m),xd.initNonuniformCatmullRom(c.z,u.z,f.z,h.z,p,x,m)}else this.curveType==="catmullrom"&&(md.initCatmullRom(c.x,u.x,f.x,h.x,this.tension),gd.initCatmullRom(c.y,u.y,f.y,h.y,this.tension),xd.initCatmullRom(c.z,u.z,f.z,h.z,this.tension));return i.set(md.calc(l),gd.calc(l),xd.calc(l)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(s.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let s=this.points[t];e.points.push(s.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(new D().fromArray(s))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function pm(n,e,t,i,s){let r=(i-e)*.5,o=(s-t)*.5,a=n*n,l=n*a;return(2*t-2*i+r+o)*l+(-3*t+3*i-2*r-o)*a+r*n+t}function hv(n,e){let t=1-n;return t*t*e}function uv(n,e){return 2*(1-n)*n*e}function fv(n,e){return n*n*e}function dl(n,e,t,i){return hv(n,e)+uv(n,t)+fv(n,i)}function dv(n,e){let t=1-n;return t*t*t*e}function pv(n,e){let t=1-n;return 3*t*t*n*e}function mv(n,e){return 3*(1-n)*n*n*e}function gv(n,e){return n*n*n*e}function pl(n,e,t,i,s){return dv(n,e)+pv(n,t)+mv(n,i)+gv(n,s)}var Al=class extends ri{constructor(e=new ae,t=new ae,i=new ae,s=new ae){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=i,this.v3=s}getPoint(e,t=new ae){let i=t,s=this.v0,r=this.v1,o=this.v2,a=this.v3;return i.set(pl(e,s.x,r.x,o.x,a.x),pl(e,s.y,r.y,o.y,a.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},zh=class extends ri{constructor(e=new D,t=new D,i=new D,s=new D){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=i,this.v3=s}getPoint(e,t=new D){let i=t,s=this.v0,r=this.v1,o=this.v2,a=this.v3;return i.set(pl(e,s.x,r.x,o.x,a.x),pl(e,s.y,r.y,o.y,a.y),pl(e,s.z,r.z,o.z,a.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Rl=class extends ri{constructor(e=new ae,t=new ae){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new ae){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new ae){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Fh=class extends ri{constructor(e=new D,t=new D){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new D){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new D){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Cl=class extends ri{constructor(e=new ae,t=new ae,i=new ae){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new ae){let i=t,s=this.v0,r=this.v1,o=this.v2;return i.set(dl(e,s.x,r.x,o.x),dl(e,s.y,r.y,o.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Pl=class extends ri{constructor(e=new D,t=new D,i=new D){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new D){let i=t,s=this.v0,r=this.v1,o=this.v2;return i.set(dl(e,s.x,r.x,o.x),dl(e,s.y,r.y,o.y),dl(e,s.z,r.z,o.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},qs=class extends ri{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new ae){let i=t,s=this.points,r=(s.length-1)*e,o=Math.floor(r),a=r-o,l=s[o===0?o:o-1],c=s[o],h=s[o>s.length-2?s.length-1:o+1],u=s[o>s.length-3?s.length-1:o+2];return i.set(pm(a,l.x,c.x,h.x,u.x),pm(a,l.y,c.y,h.y,u.y)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let s=this.points[t];e.points.push(s.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let s=e.points[t];this.points.push(new ae().fromArray(s))}return this}},Uh=Object.freeze({__proto__:null,ArcCurve:Nh,CatmullRomCurve3:Ti,CubicBezierCurve:Al,CubicBezierCurve3:zh,EllipseCurve:da,LineCurve:Rl,LineCurve3:Fh,QuadraticBezierCurve:Cl,QuadraticBezierCurve3:Pl,SplineCurve:qs}),Oh=class extends ri{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let i=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new Uh[i](t,e))}return this}getPoint(e,t){let i=e*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=i){let o=s[r]-i,a=this.curves[r],l=a.getLength(),c=l===0?0:1-o/l;return a.getPointAt(c,t)}r++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let i=0,s=this.curves.length;i<s;i++)t+=this.curves[i].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],i;for(let s=0,r=this.curves;s<r.length;s++){let o=r[s],a=o.isEllipseCurve?e*2:o.isLineCurve||o.isLineCurve3?1:o.isSplineCurve?e*o.points.length:e,l=o.getPoints(a);for(let c=0;c<l.length;c++){let h=l[c];i&&i.equals(h)||(t.push(h),i=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let s=e.curves[t];this.curves.push(s.clone())}return this.autoClose=e.autoClose,this.cacheLengths=null,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,i=this.curves.length;t<i;t++){let s=this.curves[t];e.curves.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let s=e.curves[t];this.curves.push(new Uh[s.type]().fromJSON(s))}return this.cacheLengths=null,this}},lo=class extends Oh{constructor(e){super(),this.type="Path",this.currentPoint=new ae,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,i=e.length;t<i;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let i=new Rl(this.currentPoint.clone(),new ae(e,t));return this.curves.push(i),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,i,s){let r=new Cl(this.currentPoint.clone(),new ae(e,t),new ae(i,s));return this.curves.push(r),this.currentPoint.set(i,s),this}bezierCurveTo(e,t,i,s,r,o){let a=new Al(this.currentPoint.clone(),new ae(e,t),new ae(i,s),new ae(r,o));return this.curves.push(a),this.currentPoint.set(r,o),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),i=new qs(t);return this.curves.push(i),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,i,s,r,o){let a=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(e+a,t+l,i,s,r,o),this}absarc(e,t,i,s,r,o){return this.absellipse(e,t,i,i,s,r,o),this}ellipse(e,t,i,s,r,o,a,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+c,t+h,i,s,r,o,a,l),this}absellipse(e,t,i,s,r,o,a,l){let c=new da(e,t,i,s,r,o,a,l);if(this.curves.length>0){let u=c.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Gn=class extends lo{constructor(e){super(e),this.uuid=yo(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let i=0,s=this.holes.length;i<s;i++)t[i]=this.holes[i].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let s=e.holes[t];this.holes.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,i=this.holes.length;t<i;t++){let s=this.holes[t];e.holes.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let s=e.holes[t];this.holes.push(new lo().fromJSON(s))}return this}};function xv(n,e,t=2){let i=e&&e.length,s=i?e[0]*t:n.length,r=fg(n,0,s,t,!0),o=[];if(!r||r.next===r.prev)return o;let a,l,c;if(i&&(r=Mv(n,e,r,t)),n.length>80*t){a=n[0],l=n[1];let h=a,u=l;for(let f=t;f<s;f+=t){let d=n[f],p=n[f+1];d<a&&(a=d),p<l&&(l=p),d>h&&(h=d),p>u&&(u=p)}c=Math.max(h-a,u-l),c=c!==0?32767/c:0}return Il(r,o,t,a,l,c,0),o}function fg(n,e,t,i,s){let r;if(s===Dv(n,e,t,i)>0)for(let o=e;o<t;o+=i)r=mm(o/i|0,n[o],n[o+1],r);else for(let o=t-i;o>=e;o-=i)r=mm(o/i|0,n[o],n[o+1],r);return r&&pa(r,r.next)&&(Dl(r),r=r.next),r}function co(n,e){if(!n)return n;e||(e=n);let t=n,i;do if(i=!1,!t.steiner&&(pa(t,t.next)||cn(t.prev,t,t.next)===0)){if(Dl(t),t=e=t.prev,t===t.next)break;i=!0}else t=t.next;while(i||t!==e);return e}function Il(n,e,t,i,s,r,o){if(!n)return;!o&&r&&Av(n,i,s,r);let a=n;for(;n.prev!==n.next;){let l=n.prev,c=n.next;if(r?vv(n,i,s,r):yv(n)){e.push(l.i,n.i,c.i),Dl(n),n=c.next,a=c.next;continue}if(n=c,n===a){o?o===1?(n=_v(co(n),e),Il(n,e,t,i,s,r,2)):o===2&&bv(n,e,t,i,s,r):Il(co(n),e,t,i,s,r,1);break}}}function yv(n){let e=n.prev,t=n,i=n.next;if(cn(e,t,i)>=0)return!1;let s=e.x,r=t.x,o=i.x,a=e.y,l=t.y,c=i.y,h=Math.min(s,r,o),u=Math.min(a,l,c),f=Math.max(s,r,o),d=Math.max(a,l,c),p=i.next;for(;p!==e;){if(p.x>=h&&p.x<=f&&p.y>=u&&p.y<=d&&hl(s,a,r,l,o,c,p.x,p.y)&&cn(p.prev,p,p.next)>=0)return!1;p=p.next}return!0}function vv(n,e,t,i){let s=n.prev,r=n,o=n.next;if(cn(s,r,o)>=0)return!1;let a=s.x,l=r.x,c=o.x,h=s.y,u=r.y,f=o.y,d=Math.min(a,l,c),p=Math.min(h,u,f),x=Math.max(a,l,c),m=Math.max(h,u,f),g=Sd(d,p,e,t,i),_=Sd(x,m,e,t,i),v=n.prevZ,y=n.nextZ;for(;v&&v.z>=g&&y&&y.z<=_;){if(v.x>=d&&v.x<=x&&v.y>=p&&v.y<=m&&v!==s&&v!==o&&hl(a,h,l,u,c,f,v.x,v.y)&&cn(v.prev,v,v.next)>=0||(v=v.prevZ,y.x>=d&&y.x<=x&&y.y>=p&&y.y<=m&&y!==s&&y!==o&&hl(a,h,l,u,c,f,y.x,y.y)&&cn(y.prev,y,y.next)>=0))return!1;y=y.nextZ}for(;v&&v.z>=g;){if(v.x>=d&&v.x<=x&&v.y>=p&&v.y<=m&&v!==s&&v!==o&&hl(a,h,l,u,c,f,v.x,v.y)&&cn(v.prev,v,v.next)>=0)return!1;v=v.prevZ}for(;y&&y.z<=_;){if(y.x>=d&&y.x<=x&&y.y>=p&&y.y<=m&&y!==s&&y!==o&&hl(a,h,l,u,c,f,y.x,y.y)&&cn(y.prev,y,y.next)>=0)return!1;y=y.nextZ}return!0}function _v(n,e){let t=n;do{let i=t.prev,s=t.next.next;!pa(i,s)&&pg(i,t,t.next,s)&&Ll(i,s)&&Ll(s,i)&&(e.push(i.i,t.i,s.i),Dl(t),Dl(t.next),t=n=s),t=t.next}while(t!==n);return co(t)}function bv(n,e,t,i,s,r){let o=n;do{let a=o.next.next;for(;a!==o.prev;){if(o.i!==a.i&&Pv(o,a)){let l=mg(o,a);o=co(o,o.next),l=co(l,l.next),Il(o,e,t,i,s,r,0),Il(l,e,t,i,s,r,0);return}a=a.next}o=o.next}while(o!==n)}function Mv(n,e,t,i){let s=[];for(let r=0,o=e.length;r<o;r++){let a=e[r]*i,l=r<o-1?e[r+1]*i:n.length,c=fg(n,a,l,i,!1);c===c.next&&(c.steiner=!0),s.push(Cv(c))}s.sort(wv);for(let r=0;r<s.length;r++)t=Sv(s[r],t);return t}function wv(n,e){let t=n.x-e.x;if(t===0&&(t=n.y-e.y,t===0)){let i=(n.next.y-n.y)/(n.next.x-n.x),s=(e.next.y-e.y)/(e.next.x-e.x);t=i-s}return t}function Sv(n,e){let t=Ev(n,e);if(!t)return e;let i=mg(t,n);return co(i,i.next),co(t,t.next)}function Ev(n,e){let t=e,i=n.x,s=n.y,r=-1/0,o;if(pa(n,t))return t;do{if(pa(n,t.next))return t.next;if(s<=t.y&&s>=t.next.y&&t.next.y!==t.y){let u=t.x+(s-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(u<=i&&u>r&&(r=u,o=t.x<t.next.x?t:t.next,u===i))return o}t=t.next}while(t!==e);if(!o)return null;let a=o,l=o.x,c=o.y,h=1/0;t=o;do{if(i>=t.x&&t.x>=l&&i!==t.x&&dg(s<c?i:r,s,l,c,s<c?r:i,s,t.x,t.y)){let u=Math.abs(s-t.y)/(i-t.x);Ll(t,n)&&(u<h||u===h&&(t.x>o.x||t.x===o.x&&Tv(o,t)))&&(o=t,h=u)}t=t.next}while(t!==a);return o}function Tv(n,e){return cn(n.prev,n,e.prev)<0&&cn(e.next,n,n.next)<0}function Av(n,e,t,i){let s=n;do s.z===0&&(s.z=Sd(s.x,s.y,e,t,i)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==n);s.prevZ.nextZ=null,s.prevZ=null,Rv(s)}function Rv(n){let e,t=1;do{let i=n,s;n=null;let r=null;for(e=0;i;){e++;let o=i,a=0;for(let c=0;c<t&&(a++,o=o.nextZ,!!o);c++);let l=t;for(;a>0||l>0&&o;)a!==0&&(l===0||!o||i.z<=o.z)?(s=i,i=i.nextZ,a--):(s=o,o=o.nextZ,l--),r?r.nextZ=s:n=s,s.prevZ=r,r=s;i=o}r.nextZ=null,t*=2}while(e>1);return n}function Sd(n,e,t,i,s){return n=(n-t)*s|0,e=(e-i)*s|0,n=(n|n<<8)&16711935,n=(n|n<<4)&252645135,n=(n|n<<2)&858993459,n=(n|n<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,n|e<<1}function Cv(n){let e=n,t=n;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==n);return t}function dg(n,e,t,i,s,r,o,a){return(s-o)*(e-a)>=(n-o)*(r-a)&&(n-o)*(i-a)>=(t-o)*(e-a)&&(t-o)*(r-a)>=(s-o)*(i-a)}function hl(n,e,t,i,s,r,o,a){return!(n===o&&e===a)&&dg(n,e,t,i,s,r,o,a)}function Pv(n,e){return n.next.i!==e.i&&n.prev.i!==e.i&&!Iv(n,e)&&(Ll(n,e)&&Ll(e,n)&&Lv(n,e)&&(cn(n.prev,n,e.prev)||cn(n,e.prev,e))||pa(n,e)&&cn(n.prev,n,n.next)>0&&cn(e.prev,e,e.next)>0)}function cn(n,e,t){return(e.y-n.y)*(t.x-e.x)-(e.x-n.x)*(t.y-e.y)}function pa(n,e){return n.x===e.x&&n.y===e.y}function pg(n,e,t,i){let s=dh(cn(n,e,t)),r=dh(cn(n,e,i)),o=dh(cn(t,i,n)),a=dh(cn(t,i,e));return!!(s!==r&&o!==a||s===0&&fh(n,t,e)||r===0&&fh(n,i,e)||o===0&&fh(t,n,i)||a===0&&fh(t,e,i))}function fh(n,e,t){return e.x<=Math.max(n.x,t.x)&&e.x>=Math.min(n.x,t.x)&&e.y<=Math.max(n.y,t.y)&&e.y>=Math.min(n.y,t.y)}function dh(n){return n>0?1:n<0?-1:0}function Iv(n,e){let t=n;do{if(t.i!==n.i&&t.next.i!==n.i&&t.i!==e.i&&t.next.i!==e.i&&pg(t,t.next,n,e))return!0;t=t.next}while(t!==n);return!1}function Ll(n,e){return cn(n.prev,n,n.next)<0?cn(n,e,n.next)>=0&&cn(n,n.prev,e)>=0:cn(n,e,n.prev)<0||cn(n,n.next,e)<0}function Lv(n,e){let t=n,i=!1,s=(n.x+e.x)/2,r=(n.y+e.y)/2;do t.y>r!=t.next.y>r&&t.next.y!==t.y&&s<(t.next.x-t.x)*(r-t.y)/(t.next.y-t.y)+t.x&&(i=!i),t=t.next;while(t!==n);return i}function mg(n,e){let t=Ed(n.i,n.x,n.y),i=Ed(e.i,e.x,e.y),s=n.next,r=e.prev;return n.next=e,e.prev=n,t.next=s,s.prev=t,i.next=t,t.prev=i,r.next=i,i.prev=r,i}function mm(n,e,t,i){let s=Ed(n,e,t);return i?(s.next=i.next,s.prev=i,i.next.prev=s,i.next=s):(s.prev=s,s.next=s),s}function Dl(n){n.next.prev=n.prev,n.prev.next=n.next,n.prevZ&&(n.prevZ.nextZ=n.nextZ),n.nextZ&&(n.nextZ.prevZ=n.prevZ)}function Ed(n,e,t){return{i:n,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function Dv(n,e,t,i){let s=0;for(let r=e,o=t-i;r<t;r+=i)s+=(n[o]-n[r])*(n[r+1]+n[o+1]),o=r;return s}var Td=class{static triangulate(e,t,i=2){return xv(e,t,i)}},_s=class n{static area(e){let t=e.length,i=0;for(let s=t-1,r=0;r<t;s=r++)i+=e[s].x*e[r].y-e[r].x*e[s].y;return i*.5}static isClockWise(e){return n.area(e)<0}static triangulateShape(e,t){let i=[],s=[],r=[];gm(e),xm(i,e);let o=e.length;t.forEach(gm);for(let l=0;l<t.length;l++)s.push(o),o+=t[l].length,xm(i,t[l]);let a=Td.triangulate(i,s);for(let l=0;l<a.length;l+=3)r.push(a.slice(l,l+3));return r}};function gm(n){let e=n.length;e>2&&n[e-1].equals(n[0])&&n.pop()}function xm(n,e){for(let t=0;t<e.length;t++)n.push(e[t].x),n.push(e[t].y)}var ws=class n extends Mt{constructor(e=new Gn([new ae(.5,.5),new ae(-.5,.5),new ae(-.5,-.5),new ae(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let i=this,s=[],r=[];for(let a=0,l=e.length;a<l;a++){let c=e[a];o(c)}this.setAttribute("position",new Oe(s,3)),this.setAttribute("uv",new Oe(r,2)),this.computeVertexNormals();function o(a){let l=[],c=t.curveSegments!==void 0?t.curveSegments:12,h=t.steps!==void 0?t.steps:1,u=t.depth!==void 0?t.depth:1,f=t.bevelEnabled!==void 0?t.bevelEnabled:!0,d=t.bevelThickness!==void 0?t.bevelThickness:.2,p=t.bevelSize!==void 0?t.bevelSize:d-.1,x=t.bevelOffset!==void 0?t.bevelOffset:0,m=t.bevelSegments!==void 0?t.bevelSegments:3,g=t.extrudePath,_=t.UVGenerator!==void 0?t.UVGenerator:Nv,v,y=!1,S,M,b,w;if(g){v=g.getSpacedPoints(h),y=!0,f=!1;let ue=g.isCatmullRomCurve3?g.closed:!1;S=g.computeFrenetFrames(h,ue),M=new D,b=new D,w=new D}f||(m=0,d=0,p=0,x=0);let E=a.extractPoints(c),C=E.shape,L=E.holes;if(!_s.isClockWise(C)){C=C.reverse();for(let ue=0,Ee=L.length;ue<Ee;ue++){let Me=L[ue];_s.isClockWise(Me)&&(L[ue]=Me.reverse())}}function R(ue){let Me=10000000000000001e-36,Ge=ue[0];for(let De=1;De<=ue.length;De++){let vt=De%ue.length,Ke=ue[vt],Rt=Ke.x-Ge.x,Pt=Ke.y-Ge.y,Bt=Rt*Rt+Pt*Pt,V=Math.max(Math.abs(Ke.x),Math.abs(Ke.y),Math.abs(Ge.x),Math.abs(Ge.y)),vn=Me*V*V;if(Bt<=vn){ue.splice(vt,1),De--;continue}Ge=Ke}}R(C),L.forEach(R);let P=L.length,F=C;for(let ue=0;ue<P;ue++){let Ee=L[ue];C=C.concat(Ee)}function H(ue,Ee,Me){return Ee||ht("ExtrudeGeometry: vec does not exist"),ue.clone().addScaledVector(Ee,Me)}let B=C.length;function Q(ue,Ee,Me){let Ge,De,vt,Ke=ue.x-Ee.x,Rt=ue.y-Ee.y,Pt=Me.x-ue.x,Bt=Me.y-ue.y,V=Ke*Ke+Rt*Rt,vn=Ke*Bt-Rt*Pt;if(Math.abs(vn)>Number.EPSILON){let Tt=Math.sqrt(V),Kt=Math.sqrt(Pt*Pt+Bt*Bt),Ce=Ee.x-Rt/Tt,fn=Ee.y+Ke/Tt,rt=Me.x-Bt/Kt,ft=Me.y+Pt/Kt,N=((rt-Ce)*Bt-(ft-fn)*Pt)/(Ke*Bt-Rt*Pt);Ge=Ce+Ke*N-ue.x,De=fn+Rt*N-ue.y;let A=Ge*Ge+De*De;if(A<=2)return new ae(Ge,De);vt=Math.sqrt(A/2)}else{let Tt=!1;Ke>Number.EPSILON?Pt>Number.EPSILON&&(Tt=!0):Ke<-Number.EPSILON?Pt<-Number.EPSILON&&(Tt=!0):Math.sign(Rt)===Math.sign(Bt)&&(Tt=!0),Tt?(Ge=-Rt,De=Ke,vt=Math.sqrt(V)):(Ge=Ke,De=Rt,vt=Math.sqrt(V/2))}return new ae(Ge/vt,De/vt)}let Z=[];for(let ue=0,Ee=F.length,Me=Ee-1,Ge=ue+1;ue<Ee;ue++,Me++,Ge++)Me===Ee&&(Me=0),Ge===Ee&&(Ge=0),Z[ue]=Q(F[ue],F[Me],F[Ge]);let ee=[],re,ve=Z.concat();for(let ue=0,Ee=P;ue<Ee;ue++){let Me=L[ue];re=[];for(let Ge=0,De=Me.length,vt=De-1,Ke=Ge+1;Ge<De;Ge++,vt++,Ke++)vt===De&&(vt=0),Ke===De&&(Ke=0),re[Ge]=Q(Me[Ge],Me[vt],Me[Ke]);ee.push(re),ve=ve.concat(re)}let Ne;if(m===0)Ne=_s.triangulateShape(F,L);else{let ue=[],Ee=[];for(let Me=0;Me<m;Me++){let Ge=Me/m,De=d*Math.cos(Ge*Math.PI/2),vt=p*Math.sin(Ge*Math.PI/2)+x;for(let Ke=0,Rt=F.length;Ke<Rt;Ke++){let Pt=H(F[Ke],Z[Ke],vt);qe(Pt.x,Pt.y,-De),Ge===0&&ue.push(Pt)}for(let Ke=0,Rt=P;Ke<Rt;Ke++){let Pt=L[Ke];re=ee[Ke];let Bt=[];for(let V=0,vn=Pt.length;V<vn;V++){let Tt=H(Pt[V],re[V],vt);qe(Tt.x,Tt.y,-De),Ge===0&&Bt.push(Tt)}Ge===0&&Ee.push(Bt)}}Ne=_s.triangulateShape(ue,Ee)}let K=Ne.length,_e=p+x;for(let ue=0;ue<B;ue++){let Ee=f?H(C[ue],ve[ue],_e):C[ue];y?(b.copy(S.normals[0]).multiplyScalar(Ee.x),M.copy(S.binormals[0]).multiplyScalar(Ee.y),w.copy(v[0]).add(b).add(M),qe(w.x,w.y,w.z)):qe(Ee.x,Ee.y,0)}for(let ue=1;ue<=h;ue++)for(let Ee=0;Ee<B;Ee++){let Me=f?H(C[Ee],ve[Ee],_e):C[Ee];y?(b.copy(S.normals[ue]).multiplyScalar(Me.x),M.copy(S.binormals[ue]).multiplyScalar(Me.y),w.copy(v[ue]).add(b).add(M),qe(w.x,w.y,w.z)):qe(Me.x,Me.y,u/h*ue)}for(let ue=m-1;ue>=0;ue--){let Ee=ue/m,Me=d*Math.cos(Ee*Math.PI/2),Ge=p*Math.sin(Ee*Math.PI/2)+x;for(let De=0,vt=F.length;De<vt;De++){let Ke=H(F[De],Z[De],Ge);qe(Ke.x,Ke.y,u+Me)}for(let De=0,vt=L.length;De<vt;De++){let Ke=L[De];re=ee[De];for(let Rt=0,Pt=Ke.length;Rt<Pt;Rt++){let Bt=H(Ke[Rt],re[Rt],Ge);y?qe(Bt.x,Bt.y+v[h-1].y,v[h-1].x+Me):qe(Bt.x,Bt.y,u+Me)}}}He(),Je();function He(){let ue=s.length/3;if(f){let Ee=0,Me=B*Ee;for(let Ge=0;Ge<K;Ge++){let De=Ne[Ge];Xt(De[2]+Me,De[1]+Me,De[0]+Me)}Ee=h+m*2,Me=B*Ee;for(let Ge=0;Ge<K;Ge++){let De=Ne[Ge];Xt(De[0]+Me,De[1]+Me,De[2]+Me)}}else{for(let Ee=0;Ee<K;Ee++){let Me=Ne[Ee];Xt(Me[2],Me[1],Me[0])}for(let Ee=0;Ee<K;Ee++){let Me=Ne[Ee];Xt(Me[0]+B*h,Me[1]+B*h,Me[2]+B*h)}}i.addGroup(ue,s.length/3-ue,0)}function Je(){let ue=s.length/3,Ee=0;de(F,Ee),Ee+=F.length;for(let Me=0,Ge=L.length;Me<Ge;Me++){let De=L[Me];de(De,Ee),Ee+=De.length}i.addGroup(ue,s.length/3-ue,1)}function de(ue,Ee){let Me=ue.length;for(;--Me>=0;){let Ge=Me,De=Me-1;De<0&&(De=ue.length-1);for(let vt=0,Ke=h+m*2;vt<Ke;vt++){let Rt=B*vt,Pt=B*(vt+1),Bt=Ee+Ge+Rt,V=Ee+De+Rt,vn=Ee+De+Pt,Tt=Ee+Ge+Pt;et(Bt,V,vn,Tt)}}}function qe(ue,Ee,Me){l.push(ue),l.push(Ee),l.push(Me)}function Xt(ue,Ee,Me){pt(ue),pt(Ee),pt(Me);let Ge=s.length/3,De=_.generateTopUV(i,s,Ge-3,Ge-2,Ge-1);bt(De[0]),bt(De[1]),bt(De[2])}function et(ue,Ee,Me,Ge){pt(ue),pt(Ee),pt(Ge),pt(Ee),pt(Me),pt(Ge);let De=s.length/3,vt=_.generateSideWallUV(i,s,De-6,De-3,De-2,De-1);bt(vt[0]),bt(vt[1]),bt(vt[3]),bt(vt[1]),bt(vt[2]),bt(vt[3])}function pt(ue){s.push(l[ue*3+0]),s.push(l[ue*3+1]),s.push(l[ue*3+2])}function bt(ue){r.push(ue.x),r.push(ue.y)}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes,i=this.parameters.options;return zv(t,i,e)}static fromJSON(e,t){let i=[];for(let r=0,o=e.shapes.length;r<o;r++){let a=t[e.shapes[r]];i.push(a)}let s=e.options.extrudePath;return s!==void 0&&(e.options.extrudePath=new Uh[s.type]().fromJSON(s)),new n(i,e.options)}},Nv={generateTopUV:function(n,e,t,i,s){let r=e[t*3],o=e[t*3+1],a=e[i*3],l=e[i*3+1],c=e[s*3],h=e[s*3+1];return[new ae(r,o),new ae(a,l),new ae(c,h)]},generateSideWallUV:function(n,e,t,i,s,r){let o=e[t*3],a=e[t*3+1],l=e[t*3+2],c=e[i*3],h=e[i*3+1],u=e[i*3+2],f=e[s*3],d=e[s*3+1],p=e[s*3+2],x=e[r*3],m=e[r*3+1],g=e[r*3+2];return Math.abs(a-h)<Math.abs(o-c)?[new ae(o,1-l),new ae(c,1-u),new ae(f,1-p),new ae(x,1-g)]:[new ae(a,1-l),new ae(h,1-u),new ae(d,1-p),new ae(m,1-g)]}};function zv(n,e,t){if(t.shapes=[],Array.isArray(n))for(let i=0,s=n.length;i<s;i++){let r=n[i];t.shapes.push(r.uuid)}else t.shapes.push(n.uuid);return t.options=Object.assign({},e),e.extrudePath!==void 0&&(t.options.extrudePath=e.extrudePath.toJSON()),t}var ho=class n extends Mt{constructor(e=[new ae(0,-.5),new ae(.5,0),new ae(0,.5)],t=12,i=0,s=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:i,phiLength:s},t=Math.floor(t),s=Et(s,0,Math.PI*2);let r=[],o=[],a=[],l=[],c=[],h=1/t,u=new D,f=new ae,d=new D,p=new D,x=new D,m=0,g=0;for(let _=0;_<=e.length-1;_++)switch(_){case 0:m=e[_+1].x-e[_].x,g=e[_+1].y-e[_].y,d.x=g*1,d.y=-m,d.z=g*0,x.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case e.length-1:x.normalize(),l.push(x.x,x.y,x.z);break;default:m=e[_+1].x-e[_].x,g=e[_+1].y-e[_].y,d.x=g*1,d.y=-m,d.z=g*0,p.copy(d),d.x+=x.x,d.y+=x.y,d.z+=x.z,d.normalize(),l.push(d.x,d.y,d.z),x.copy(p)}for(let _=0;_<=t;_++){let v=i+_*h*s,y=Math.sin(v),S=Math.cos(v);for(let M=0;M<=e.length-1;M++){u.x=e[M].x*y,u.y=e[M].y,u.z=e[M].x*S,o.push(u.x,u.y,u.z),f.x=_/t,f.y=M/(e.length-1),a.push(f.x,f.y);let b=l[3*M+0]*y,w=l[3*M+1],E=l[3*M+0]*S;c.push(b,w,E)}}for(let _=0;_<t;_++)for(let v=0;v<e.length-1;v++){let y=v+_*e.length,S=y,M=y+e.length,b=y+e.length+1,w=y+1;r.push(S,M,w),r.push(b,w,M)}this.setIndex(r),this.setAttribute("position",new Oe(o,3)),this.setAttribute("uv",new Oe(a,2)),this.setAttribute("normal",new Oe(c,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.points,e.segments,e.phiStart,e.phiLength)}},Nl=class n extends Dh{constructor(e=1,t=0){let i=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],s=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(i,s,e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},oi=class n extends Mt{constructor(e=1,t=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:s};let r=e/2,o=t/2,a=Math.floor(i),l=Math.floor(s),c=a+1,h=l+1,u=e/a,f=t/l,d=[],p=[],x=[],m=[];for(let g=0;g<h;g++){let _=g*f-o;for(let v=0;v<c;v++){let y=v*u-r;p.push(y,-_,0),x.push(0,0,1),m.push(v/a),m.push(1-g/l)}}for(let g=0;g<l;g++)for(let _=0;_<a;_++){let v=_+c*g,y=_+c*(g+1),S=_+1+c*(g+1),M=_+1+c*g;d.push(v,y,M),d.push(y,S,M)}this.setIndex(d),this.setAttribute("position",new Oe(p,3)),this.setAttribute("normal",new Oe(x,3)),this.setAttribute("uv",new Oe(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.widthSegments,e.heightSegments)}},ma=class n extends Mt{constructor(e=.5,t=1,i=32,s=1,r=0,o=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:i,phiSegments:s,thetaStart:r,thetaLength:o},i=Math.max(3,i),s=Math.max(1,s);let a=[],l=[],c=[],h=[],u=e,f=(t-e)/s,d=new D,p=new ae;for(let x=0;x<=s;x++){for(let m=0;m<=i;m++){let g=r+m/i*o;d.x=u*Math.cos(g),d.y=u*Math.sin(g),l.push(d.x,d.y,d.z),c.push(0,0,1),p.x=(d.x/t+1)/2,p.y=(d.y/t+1)/2,h.push(p.x,p.y)}u+=f}for(let x=0;x<s;x++){let m=x*(i+1);for(let g=0;g<i;g++){let _=g+m,v=_,y=_+i+1,S=_+i+2,M=_+1;a.push(v,y,M),a.push(y,S,M)}}this.setIndex(a),this.setAttribute("position",new Oe(l,3)),this.setAttribute("normal",new Oe(c,3)),this.setAttribute("uv",new Oe(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}},zl=class n extends Mt{constructor(e=new Gn([new ae(0,.5),new ae(-.5,-.5),new ae(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let i=[],s=[],r=[],o=[],a=0,l=0;if(Array.isArray(e)===!1)c(e);else for(let h=0;h<e.length;h++)c(e[h]),this.addGroup(a,l,h),a+=l,l=0;this.setIndex(i),this.setAttribute("position",new Oe(s,3)),this.setAttribute("normal",new Oe(r,3)),this.setAttribute("uv",new Oe(o,2));function c(h){let u=s.length/3,f=h.extractPoints(t),d=f.shape,p=f.holes;_s.isClockWise(d)===!1&&(d=d.reverse());for(let m=0,g=p.length;m<g;m++){let _=p[m];_s.isClockWise(_)===!0&&(p[m]=_.reverse())}let x=_s.triangulateShape(d,p);for(let m=0,g=p.length;m<g;m++){let _=p[m];d=d.concat(_)}for(let m=0,g=d.length;m<g;m++){let _=d[m];s.push(_.x,_.y,0),r.push(0,0,1),o.push(_.x,_.y)}for(let m=0,g=x.length;m<g;m++){let _=x[m],v=_[0]+u,y=_[1]+u,S=_[2]+u;i.push(v,y,S),l+=3}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes;return Fv(t,e)}static fromJSON(e,t){let i=[];for(let s=0,r=e.shapes.length;s<r;s++){let o=t[e.shapes[s]];i.push(o)}return new n(i,e.curveSegments)}};function Fv(n,e){if(e.shapes=[],Array.isArray(n))for(let t=0,i=n.length;t<i;t++){let s=n[t];e.shapes.push(s.uuid)}else e.shapes.push(n.uuid);return e}var qt=class n extends Mt{constructor(e=1,t=32,i=16,s=0,r=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:s,phiLength:r,thetaStart:o,thetaLength:a},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));let l=Math.min(o+a,Math.PI),c=0,h=[],u=new D,f=new D,d=[],p=[],x=[],m=[];for(let g=0;g<=i;g++){let _=[],v=g/i,y=o+v*a,S=e*Math.cos(y),M=Math.sqrt(e*e-S*S),b=0;g===0&&o===0?b=.5/t:g===i&&l===Math.PI&&(b=-.5/t);for(let w=0;w<=t;w++){let E=w/t,C=s+E*r;u.x=-M*Math.cos(C),u.y=S,u.z=M*Math.sin(C),p.push(u.x,u.y,u.z),f.copy(u).normalize(),x.push(f.x,f.y,f.z),m.push(E+b,1-v),_.push(c++)}h.push(_)}for(let g=0;g<i;g++)for(let _=0;_<t;_++){let v=h[g][_+1],y=h[g][_],S=h[g+1][_],M=h[g+1][_+1];(g!==0||o>0)&&d.push(v,y,M),(g!==i-1||l<Math.PI)&&d.push(y,S,M)}this.setIndex(d),this.setAttribute("position",new Oe(p,3)),this.setAttribute("normal",new Oe(x,3)),this.setAttribute("uv",new Oe(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var yi=class n extends Mt{constructor(e=1,t=.4,i=12,s=48,r=Math.PI*2,o=0,a=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:i,tubularSegments:s,arc:r,thetaStart:o,thetaLength:a},i=Math.floor(i),s=Math.floor(s);let l=[],c=[],h=[],u=[],f=new D,d=new D,p=new D;for(let x=0;x<=i;x++){let m=o+x/i*a;for(let g=0;g<=s;g++){let _=g/s*r;d.x=(e+t*Math.cos(m))*Math.cos(_),d.y=(e+t*Math.cos(m))*Math.sin(_),d.z=t*Math.sin(m),c.push(d.x,d.y,d.z),f.x=e*Math.cos(_),f.y=e*Math.sin(_),p.subVectors(d,f).normalize(),h.push(p.x,p.y,p.z),u.push(g/s),u.push(x/i)}}for(let x=1;x<=i;x++)for(let m=1;m<=s;m++){let g=(s+1)*x+m-1,_=(s+1)*(x-1)+m-1,v=(s+1)*(x-1)+m,y=(s+1)*x+m;l.push(g,_,y),l.push(_,v,y)}this.setIndex(l),this.setAttribute("position",new Oe(c,3)),this.setAttribute("normal",new Oe(h,3)),this.setAttribute("uv",new Oe(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc,e.thetaStart,e.thetaLength)}};var uo=class n extends Mt{constructor(e=new Pl(new D(-1,-1,0),new D(-1,1,0),new D(1,1,0)),t=64,i=1,s=8,r=!1){super(),this.type="TubeGeometry",this.parameters={path:e,tubularSegments:t,radius:i,radialSegments:s,closed:r};let o=e.computeFrenetFrames(t,r);this.tangents=o.tangents,this.normals=o.normals,this.binormals=o.binormals;let a=new D,l=new D,c=new ae,h=new D,u=[],f=[],d=[],p=[];x(),this.setIndex(p),this.setAttribute("position",new Oe(u,3)),this.setAttribute("normal",new Oe(f,3)),this.setAttribute("uv",new Oe(d,2));function x(){for(let v=0;v<t;v++)m(v);m(r===!1?t:0),_(),g()}function m(v){h=e.getPointAt(v/t,h);let y=o.normals[v],S=o.binormals[v];for(let M=0;M<=s;M++){let b=M/s*Math.PI*2,w=Math.sin(b),E=-Math.cos(b);l.x=E*y.x+w*S.x,l.y=E*y.y+w*S.y,l.z=E*y.z+w*S.z,l.normalize(),f.push(l.x,l.y,l.z),a.x=h.x+i*l.x,a.y=h.y+i*l.y,a.z=h.z+i*l.z,u.push(a.x,a.y,a.z)}}function g(){for(let v=1;v<=t;v++)for(let y=1;y<=s;y++){let S=(s+1)*(v-1)+(y-1),M=(s+1)*v+(y-1),b=(s+1)*v+y,w=(s+1)*(v-1)+y;p.push(S,M,w),p.push(M,b,w)}}function _(){for(let v=0;v<=t;v++)for(let y=0;y<=s;y++)c.x=v/t,c.y=y/s,d.push(c.x,c.y)}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return e.path=this.parameters.path.toJSON(),e}static fromJSON(e){return new n(new Uh[e.path.type]().fromJSON(e.path),e.tubularSegments,e.radius,e.radialSegments,e.closed)}};function _o(n){let e={};for(let t in n){e[t]={};for(let i in n[t]){let s=n[t][i];if(ym(s))s.isRenderTargetTexture?(lt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=s.clone();else if(Array.isArray(s))if(ym(s[0])){let r=[];for(let o=0,a=s.length;o<a;o++)r[o]=s[o].clone();e[t][i]=r}else e[t][i]=s.slice();else e[t][i]=s}}return e}function li(n){let e={};for(let t=0;t<n.length;t++){let i=_o(n[t]);for(let s in i)e[s]=i[s]}return e}function ym(n){return n&&(n.isColor||n.isMatrix3||n.isMatrix4||n.isVector2||n.isVector3||n.isVector4||n.isTexture||n.isQuaternion)}function Uv(n){let e=[];for(let t=0;t<n.length;t++)e.push(n[t].clone());return e}function ep(n){let e=n.getRenderTarget();return e===null?n.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:At.workingColorSpace}var ds={clone:_o,merge:li},Ov=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Bv=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,dn=class extends Ws{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Ov,this.fragmentShader=Bv,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=_o(e.uniforms),this.uniformsGroups=Uv(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let s in this.uniforms){let o=this.uniforms[s].value;o&&o.isTexture?t.uniforms[s]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[s]={type:"m4",value:o.toArray()}:t.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let i={};for(let s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let i in e.uniforms){let s=e.uniforms[i];switch(this.uniforms[i]={},s.type){case"t":this.uniforms[i].value=t[s.value]||null;break;case"c":this.uniforms[i].value=new ye().setHex(s.value);break;case"v2":this.uniforms[i].value=new ae().fromArray(s.value);break;case"v3":this.uniforms[i].value=new D().fromArray(s.value);break;case"v4":this.uniforms[i].value=new an().fromArray(s.value);break;case"m3":this.uniforms[i].value=new ut().fromArray(s.value);break;case"m4":this.uniforms[i].value=new _t().fromArray(s.value);break;default:this.uniforms[i].value=s.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let i in e.extensions)this.extensions[i]=e.extensions[i];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},wr=class extends dn{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},vi=class extends Ws{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new ye(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ye(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Bu,this.normalScale=new ae(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Oi,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},tn=class extends vi{constructor(e){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new ae(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return Et(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(t){this.ior=(1+.4*t)/(1-.4*t)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new ye(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new ye(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new ye(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){this._anisotropy>0!=e>0&&this.version++,this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){this._clearcoat>0!=e>0&&this.version++,this._clearcoat=e}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(e){this._diffuseRoughness>0!=e>0&&this.version++,this._diffuseRoughness=e}get iridescence(){return this._iridescence}set iridescence(e){this._iridescence>0!=e>0&&this.version++,this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){this._dispersion>0!=e>0&&this.version++,this._dispersion=e}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(e){this._retroreflectivity>0!=e>0&&this.version++,this._retroreflectivity=e}get sheen(){return this._sheen}set sheen(e){this._sheen>0!=e>0&&this.version++,this._sheen=e}get transmission(){return this._transmission}set transmission(e){this._transmission>0!=e>0&&this.version++,this._transmission=e}get iridescenceThicknessRange(){return no('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(e){no('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),this.iridescenceThicknessMinimum=e[0],this.iridescenceThicknessMaximum=e[1]}copy(e){return super.copy(e),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.diffuseRoughness=e.diffuseRoughness,this.diffuseRoughnessMap=e.diffuseRoughnessMap,this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum,this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.retroreflectivity=e.retroreflectivity,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}};var Bh=class extends Ws{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Jm,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},kh=class extends Ws{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Qo(n,e){return!n||n.constructor===e?n:typeof e.BYTES_PER_ELEMENT=="number"?new e(n):Array.prototype.slice.call(n)}function ph(n){return n!==void 0&&n.inTangents!==void 0&&n.outTangents!==void 0}var Sr=class{constructor(e,t,i,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new t.constructor(i),this.sampleValues=t,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,i=this._cachedIndex,s=t[i],r=t[i-1];n:{e:{let o;t:{i:if(!(e<s)){for(let a=i+2;;){if(s===void 0){if(e<r)break i;return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===a)break;if(r=s,s=t[++i],e<s)break e}o=t.length;break t}if(!(e>=r)){let a=t[1];e<a&&(i=2,r=a);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(s=r,r=t[--i-1],e>=r)break e}o=i,i=0;break t}break n}for(;i<o;){let a=i+o>>>1;e<t[a]?o=a:i=a+1}if(s=t[i],r=t[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,s)}return this.interpolate_(i,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,i=this.sampleValues,s=this.valueSize,r=e*s;for(let o=0;o!==s;++o)t[o]=i[r+o];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Hh=class extends Sr{constructor(e,t,i,s){super(e,t,i,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:_d,endingEnd:_d}}intervalChanged_(e,t,i){let s=this.parameterPositions,r=e-2,o=e+1,a=s[r],l=s[o];if(a===void 0)switch(this.getSettings_().endingStart){case bd:r=e,a=2*t-i;break;case Md:r=s.length-2,a=t+s[r]-s[r+1];break;default:r=e,a=i}if(l===void 0)switch(this.getSettings_().endingEnd){case bd:o=e,l=2*i-t;break;case Md:o=1,l=i+s[1]-s[0];break;default:o=e-1,l=t}let c=(i-t)*.5,h=this.valueSize;this._weightPrev=c/(t-a),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=o*h}interpolate_(e,t,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this._offsetPrev,u=this._offsetNext,f=this._weightPrev,d=this._weightNext,p=(i-t)/(s-t),x=p*p,m=x*p,g=-f*m+2*f*x-f*p,_=(1+f)*m+(-1.5-2*f)*x+(-.5+f)*p+1,v=(-1-d)*m+(1.5+d)*x+.5*p,y=d*m-d*x;for(let S=0;S!==a;++S)r[S]=g*o[h+S]+_*o[c+S]+v*o[l+S]+y*o[u+S];return r}},Gh=class extends Sr{constructor(e,t,i,s){super(e,t,i,s)}interpolate_(e,t,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=(i-t)/(s-t),u=1-h;for(let f=0;f!==a;++f)r[f]=o[c+f]*u+o[l+f]*h;return r}},Vh=class extends Sr{constructor(e,t,i,s){super(e,t,i,s)}interpolate_(e){return this.copySampleValue_(e-1)}},Wh=class extends Sr{interpolate_(e,t,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this.inTangents,u=this.outTangents;if(!h||!u){let p=(i-t)/(s-t),x=1-p;for(let m=0;m!==a;++m)r[m]=o[c+m]*x+o[l+m]*p;return r}let f=a*2,d=e-1;for(let p=0;p!==a;++p){let x=o[c+p],m=o[l+p],g=d*f+p*2,_=u[g],v=u[g+1],y=e*f+p*2,S=h[y],M=h[y+1],b=Hv(i,t,_,S,s);r[p]=gg(b,x,v,M,m)}return r}};function gg(n,e,t,i,s){let r=1-n;return r*r*r*e+3*r*r*n*t+3*r*n*n*i+n*n*n*s}function kv(n,e,t,i,s){let r=1-n;return 3*r*r*(t-e)+6*r*n*(i-t)+3*n*n*(s-i)}function Hv(n,e,t,i,s){let r=(n-e)/(s-e);for(let o=0;o<8;o++){let a=gg(r,e,t,i,s)-n;if(Math.abs(a)<1e-10)break;let l=kv(r,e,t,i,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-a/l))}return r}var Bi=class{constructor(e,t,i,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Qo(t,this.TimeBufferType),this.values=Qo(i,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,i;if(t.toJSON!==this.toJSON)i=t.toJSON(e);else{i={name:e.name,times:Qo(e.times,Array),values:Qo(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(i.interpolation=s),ph(e.settings)&&(i.settings={inTangents:Qo(e.settings.inTangents,Array),outTangents:Qo(e.settings.outTangents,Array)})}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new Vh(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Gh(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Hh(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Wh(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case ml:t=this.InterpolantFactoryMethodDiscrete;break;case Rh:t=this.InterpolantFactoryMethodLinear;break;case xh:t=this.InterpolantFactoryMethodSmooth;break;case vd:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return lt("KeyframeTrack:",i),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ml;case this.InterpolantFactoryMethodLinear:return Rh;case this.InterpolantFactoryMethodSmooth:return xh;case this.InterpolantFactoryMethodBezier:return vd}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let i=0,s=t.length;i!==s;++i)t[i]+=e;ph(this.settings)&&(vm(this.settings.inTangents,e),vm(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let i=0,s=t.length;i!==s;++i)t[i]*=e;ph(this.settings)&&(_m(this.settings.inTangents,e),_m(this.settings.outTangents,e))}return this}trim(e,t){let i=this.times,s=i.length,r=0,o=s-1;for(;r!==s&&i[r]<e;)++r;for(;o!==-1&&i[o]>t;)--o;if(++o,r!==0||o!==s){r>=o&&(o=Math.max(o,1),r=o-1);let a=this.getValueSize();this.times=i.slice(r,o),this.values=this.values.slice(r*a,o*a)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(ht("KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,s=this.values,r=i.length;r===0&&(ht("KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==r;a++){let l=i[a];if(typeof l=="number"&&isNaN(l)){ht("KeyframeTrack: Time is not a valid number.",this,a,l),e=!1;break}if(o!==null&&o>l){ht("KeyframeTrack: Out of order keys.",this,a,l,o),e=!1;break}o=l}if(s!==void 0&&Cy(s))for(let a=0,l=s.length;a!==l;++a){let c=s[a];if(isNaN(c)){ht("KeyframeTrack: Value is not a valid number.",this,a,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),i=this.getValueSize(),s=this.getInterpolation()===xh,r=e.length-1,o=1;for(let a=1;a<r;++a){let l=!1,c=e[a],h=e[a+1];if(c!==h&&(a!==1||c!==e[0]))if(s)l=!0;else{let u=a*i,f=u-i,d=u+i;for(let p=0;p!==i;++p){let x=t[u+p];if(x!==t[f+p]||x!==t[d+p]){l=!0;break}}}if(l){if(a!==o){e[o]=e[a];let u=a*i,f=o*i;for(let d=0;d!==i;++d)t[f+d]=t[u+d]}++o}}if(r>0){e[o]=e[r];for(let a=r*i,l=o*i,c=0;c!==i;++c)t[l+c]=t[a+c];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=t.slice(0,o*i)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),i=this.constructor,s=new i(this.name,e,t);return s.createInterpolant=this.createInterpolant,ph(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function vm(n,e){for(let t=0,i=n.length;t!==i;t+=2)n[t]+=e}function _m(n,e){for(let t=0,i=n.length;t!==i;t+=2)n[t]*=e}Bi.prototype.ValueTypeName="";Bi.prototype.TimeBufferType=Float32Array;Bi.prototype.ValueBufferType=Float32Array;Bi.prototype.DefaultInterpolation=Rh;var Er=class extends Bi{constructor(e,t,i){super(e,t,i)}};Er.prototype.ValueTypeName="bool";Er.prototype.ValueBufferType=Array;Er.prototype.DefaultInterpolation=ml;Er.prototype.InterpolantFactoryMethodLinear=void 0;Er.prototype.InterpolantFactoryMethodSmooth=void 0;var Xh=class extends Bi{constructor(e,t,i,s){super(e,t,i,s)}};Xh.prototype.ValueTypeName="color";var qh=class extends Bi{constructor(e,t,i,s){super(e,t,i,s)}};qh.prototype.ValueTypeName="number";var Yh=class extends Sr{constructor(e,t,i,s){super(e,t,i,s)}interpolate_(e,t,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=(i-t)/(s-t),c=e*a;for(let h=c+a;c!==h;c+=4)kn.slerpFlat(r,0,o,c-a,o,c,l);return r}},Fl=class extends Bi{constructor(e,t,i,s){super(e,t,i,s)}InterpolantFactoryMethodLinear(e){return new Yh(this.times,this.values,this.getValueSize(),e)}};Fl.prototype.ValueTypeName="quaternion";Fl.prototype.InterpolantFactoryMethodSmooth=void 0;var Tr=class extends Bi{constructor(e,t,i){super(e,t,i)}};Tr.prototype.ValueTypeName="string";Tr.prototype.ValueBufferType=Array;Tr.prototype.DefaultInterpolation=ml;Tr.prototype.InterpolantFactoryMethodLinear=void 0;Tr.prototype.InterpolantFactoryMethodSmooth=void 0;var $h=class extends Bi{constructor(e,t,i,s){super(e,t,i,s)}};$h.prototype.ValueTypeName="vector";var vh={enabled:!1,files:{},add:function(n,e){this.enabled!==!1&&(bm(n)||(this.files[n]=e))},get:function(n){if(this.enabled!==!1&&!bm(n))return this.files[n]},remove:function(n){delete this.files[n]},clear:function(){this.files={}}};function bm(n){try{let e=n.slice(n.indexOf(":")+1);return new URL(e).protocol==="blob:"}catch{return!1}}var Zh=class{constructor(e,t,i){let s=this,r=!1,o=0,a=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=i,this._abortController=null,this.itemStart=function(h){a++,r===!1&&s.onStart!==void 0&&s.onStart(h,o,a),r=!0},this.itemEnd=function(h){o++,s.onProgress!==void 0&&s.onProgress(h,o,a),o===a&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,f=c.length;u<f;u+=2){let d=c[u],p=c[u+1];if(d.global&&(d.lastIndex=0),d.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},xg=new Zh,ga=class{constructor(e){this.manager=e!==void 0?e:xg,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let i=this;return new Promise(function(s,r){i.load(e,s,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};ga.DEFAULT_MATERIAL_NAME="__DEFAULT";var Ko=new WeakMap,Jh=class extends ga{constructor(e){super(e)}load(e,t,i,s){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,o=vh.get(`image:${e}`);if(o!==void 0){if(o.complete===!0)r.manager.itemStart(e),setTimeout(function(){t&&t(o),r.manager.itemEnd(e)},0);else{let u=Ko.get(o);u===void 0&&(u=[],Ko.set(o,u)),u.push({onLoad:t,onError:s})}return o}let a=ra("img");function l(){h(),t&&t(this);let u=Ko.get(this)||[];for(let f=0;f<u.length;f++){let d=u[f];d.onLoad&&d.onLoad(this)}Ko.delete(this),r.manager.itemEnd(e)}function c(u){h(),s&&s(u),vh.remove(`image:${e}`);let f=Ko.get(this)||[];for(let d=0;d<f.length;d++){let p=f[d];p.onError&&p.onError(u)}Ko.delete(this),r.manager.itemError(e),r.manager.itemEnd(e)}function h(){a.removeEventListener("load",l,!1),a.removeEventListener("error",c,!1)}return a.addEventListener("load",l,!1),a.addEventListener("error",c,!1),e.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(a.crossOrigin=this.crossOrigin),vh.add(`image:${e}`,a),r.manager.itemStart(e),a.fetchPriority=this.priority,a.src=e,a}};var xa=class extends ga{constructor(e){super(e)}load(e,t,i,s){let r=new si,o=new Jh(this.manager);return o.setPriority(this.priority),o.setCache(this.cache),o.setCrossOrigin(this.crossOrigin),o.setPath(this.path),o.load(e,function(a){r.image=a,r.needsUpdate=!0,t!==void 0&&t(r)},i,s),r}},ya=class extends Hn{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new ye(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}};var yd=new _t,Mm=new D,wm=new D,va=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new ae(512,512),this.mapType=ai,this.map=null,this.mapPass=null,this.matrix=new _t,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new br,this._frameExtents=new ae(1,1),this._viewportCount=1,this._viewports=[new an(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;Mm.setFromMatrixPosition(e.matrixWorld),t.position.copy(Mm),wm.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(wm),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,i,s){yd.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),i.setFromProjectionMatrix(yd,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,o=s?s.z/r.x:1,a=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;e.coordinateSystem===sa||e.reversedDepth?t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,1,0,0,0,0,1):t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,.5,.5,0,0,0,1),t.multiply(yd)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},mh=new D,gh=new kn,ys=new D,Ul=class extends Hn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new _t,this.projectionMatrix=new _t,this.projectionMatrixInverse=new _t,this.coordinateSystem=Xi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(mh,gh,ys),ys.x===1&&ys.y===1&&ys.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(mh,gh,ys.set(1,1,1)).invert()}updateWorldMatrix(e,t,i=!1){super.updateWorldMatrix(e,t,i),this.matrixWorld.decompose(mh,gh,ys),ys.x===1&&ys.y===1&&ys.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(mh,gh,ys.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},vr=new D,Sm=new ae,Em=new ae,Jn=class extends Ul{constructor(e=50,t=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=io*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(ul*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return io*2*Math.atan(Math.tan(ul*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){vr.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(vr.x,vr.y).multiplyScalar(-e/vr.z),vr.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(vr.x,vr.y).multiplyScalar(-e/vr.z)}getViewSize(e,t){return this.getViewBounds(e,Sm,Em),t.subVectors(Em,Sm)}setViewOffset(e,t,i,s,r,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(ul*.5*this.fov)/this.zoom,i=2*t,s=this.aspect*i,r=-.5*s,o=this.view;if(this.view!==null&&this.view.enabled){let l=o.fullWidth,c=o.fullHeight;r+=o.offsetX*s/l,t-=o.offsetY*i/c,s*=o.width/l,i*=o.height/c}let a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},Ad=class extends va{constructor(){super(new Jn(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(e){let t=this.camera,i=io*2*e.angle*this.focus,s=this.mapSize.width/this.mapSize.height*this.aspect,r=e.distance||t.far;(i!==t.fov||s!==t.aspect||r!==t.far)&&(t.fov=i,t.aspect=s,t.far=r,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this.aspect=e.aspect,this}toJSON(){let e=super.toJSON();return e.focus=this.focus,e.aspect=this.aspect,e}},Ol=class extends ya{constructor(e,t,i=0,s=Math.PI/3,r=0,o=2){super(e,t),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(Hn.DEFAULT_UP),this.updateMatrix(),this.target=new Hn,this.distance=i,this.angle=s,this.penumbra=r,this.decay=o,this.map=null,this.shadow=new Ad}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.map=e.map,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.angle=this.angle,t.object.decay=this.decay,t.object.penumbra=this.penumbra,t.object.target=this.target.uuid,this.map&&this.map.isTexture&&(t.object.map=this.map.toJSON(e).uuid),t.object.shadow=this.shadow.toJSON(),t}},Rd=class extends va{constructor(){super(new Jn(90,1,.5,500)),this.isPointLightShadow=!0}},Bl=class extends ya{constructor(e,t,i=0,s=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=i,this.decay=s,this.shadow=new Rd}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.decay=this.decay,t.object.shadow=this.shadow.toJSON(),t}},Ys=class extends Ul{constructor(e=-1,t=1,i=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=i-e,o=i+e,a=s+t,l=s-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,o=r+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Cd=class extends va{constructor(){super(new Ys(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Ar=class extends ya{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Hn.DEFAULT_UP),this.updateMatrix(),this.target=new Hn,this.shadow=new Cd}dispose(){super.dispose(),this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var ea=-90,ta=1,_a=class extends Hn{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new Jn(ea,ta,e,t);s.layers=this.layers,this.add(s);let r=new Jn(ea,ta,e,t);r.layers=this.layers,this.add(r);let o=new Jn(ea,ta,e,t);o.layers=this.layers,this.add(o);let a=new Jn(ea,ta,e,t);a.layers=this.layers,this.add(a);let l=new Jn(ea,ta,e,t);l.layers=this.layers,this.add(l);let c=new Jn(ea,ta,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[i,s,r,o,a,l]=t;for(let c of t)this.remove(c);if(e===Xi)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===sa)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,o,a,l,c,h]=this.children,u=e.getRenderTarget(),f=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let x=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let m=!1;e.isWebGLRenderer===!0?m=e.state.buffers.depth.getReversed():m=e.reversedDepthBuffer,e.setRenderTarget(i,0,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(i,1,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(i,2,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(i,3,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(i,4,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),i.texture.mipmapsAutoUpdate=x,e.setRenderTarget(i,5,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(u,f,d),e.xr.enabled=p,i.texture.needsPMREMUpdate=!0}},jh=class extends Jn{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}},kl=class{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(e){this._document=e,e.hidden!==void 0&&(this._pageVisibilityHandler=Gv.bind(this),e.addEventListener("visibilitychange",this._pageVisibilityHandler,!1))}disconnect(){this._pageVisibilityHandler!==null&&(this._document.removeEventListener("visibilitychange",this._pageVisibilityHandler),this._pageVisibilityHandler=null),this._document=null}getDelta(){return this._delta/1e3}getElapsed(){return this._elapsed/1e3}getTimescale(){return this._timescale}setTimescale(e){return this._timescale=e,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(e){return this._pageVisibilityHandler!==null&&this._document.hidden===!0?this._delta=0:(this._previousTime=this._currentTime,this._currentTime=(e!==void 0?e:performance.now())-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta),this}};function Gv(){this._document.hidden===!1&&this.reset()}var tp="\\[\\]\\.:\\/",Vv=new RegExp("["+tp+"]","g"),np="[^"+tp+"]",Wv="[^"+tp.replace("\\.","")+"]",Xv=/((?:WC+[\/:])*)/.source.replace("WC",np),qv=/(WCOD+)?/.source.replace("WCOD",Wv),Yv=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",np),$v=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",np),Zv=new RegExp("^"+Xv+qv+Yv+$v+"$"),Jv=["material","materials","bones","map"],Pd=class{constructor(e,t,i){let s=i||rn.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,s)}getValue(e,t){this.bind();let i=this._targetGroup.nCachedObjects_,s=this._bindings[i];s!==void 0&&s.getValue(e,t)}setValue(e,t){let i=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=i.length;s!==r;++s)i[s].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].unbind()}},rn=class n{constructor(e,t,i){this.path=t,this.parsedPath=i||n.parseTrackName(t),this.node=n.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,i){return e&&e.isAnimationObjectGroup?new n.Composite(e,t,i):new n(e,t,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Vv,"")}static parseTrackName(e){let t=Zv.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},s=i.nodeName&&i.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=i.nodeName.substring(s+1);Jv.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,s),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(t);if(i!==void 0)return i}if(e.children){let i=function(r){for(let o=0;o<r.length;o++){let a=r[o];if(a.name===t||a.uuid===t)return a;let l=i(a.children);if(l)return l}return null},s=i(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)e[t++]=i[s]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,i=t.objectName,s=t.propertyName,r=t.propertyIndex;if(e||(e=n.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){lt("PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let c=t.objectIndex;switch(i){case"materials":if(!e.material){ht("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){ht("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){ht("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){ht("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){ht("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[i]===void 0){ht("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[i]}if(c!==void 0){if(e[c]===void 0){ht("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let o=e[s];if(o===void 0){let c=t.nodeName;ht("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?a=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){ht("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){ht("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}l=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=r}else o.fromArray!==void 0&&o.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(l=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};rn.Composite=Pd;rn.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};rn.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};rn.prototype.GetterByBindingType=[rn.prototype._getValue_direct,rn.prototype._getValue_array,rn.prototype._getValue_arrayElement,rn.prototype._getValue_toArray];rn.prototype.SetterByBindingTypeAndVersioning=[[rn.prototype._setValue_direct,rn.prototype._setValue_direct_setNeedsUpdate,rn.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[rn.prototype._setValue_array,rn.prototype._setValue_array_setNeedsUpdate,rn.prototype._setValue_array_setMatrixWorldNeedsUpdate],[rn.prototype._setValue_arrayElement,rn.prototype._setValue_arrayElement_setNeedsUpdate,rn.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[rn.prototype._setValue_fromArray,rn.prototype._setValue_fromArray_setNeedsUpdate,rn.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var ET=new Float32Array(1);var Tm=new _t,fo=class{constructor(e,t,i=0,s=1/0){this.ray=new ha(e,t),this.near=i,this.far=s,this.camera=null,this.layers=new la,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,t.projectionMatrix.elements[14]).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):ht("Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return Tm.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Tm),this}intersectObject(e,t=!0,i=[]){return Id(e,this,i,t),i.sort(Am),i}intersectObjects(e,t=!0,i=[]){for(let s=0,r=e.length;s<r;s++)Id(e[s],this,i,t);return i.sort(Am),i}};function Am(n,e){return n.distance-e.distance}function Id(n,e,t,i){let s=!0;if(n.layers.test(e.layers)&&n.raycast(e,t)===!1&&(s=!1),s===!0&&i===!0){let r=n.children;for(let o=0,a=r.length;o<a;o++)Id(r[o],e,t,!0)}}var lp=class lp{constructor(e,t,i,s){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,i,s)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let i=0;i<4;i++)this.elements[i]=e[i+t];return this}set(e,t,i,s){let r=this.elements;return r[0]=e,r[2]=t,r[1]=i,r[3]=s,this}};lp.prototype.isMatrix2=!0;var Ld=lp;function ip(n,e,t,i){let s=jv(i);switch(t){case Vd:return n*e;case ru:return n*e/s.components*s.byteLength;case ou:return n*e/s.components*s.byteLength;case Ir:return n*e*2/s.components*s.byteLength;case au:return n*e*2/s.components*s.byteLength;case Wd:return n*e*3/s.components*s.byteLength;case fs:return n*e*4/s.components*s.byteLength;case lu:return n*e*4/s.components*s.byteLength;case $l:case Zl:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case Jl:case jl:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case hu:case fu:return Math.max(n,16)*Math.max(e,8)/4;case cu:case uu:return Math.max(n,8)*Math.max(e,8)/2;case du:case pu:case gu:case xu:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case mu:case Ql:case yu:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case vu:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case _u:return Math.floor((n+4)/5)*Math.floor((e+3)/4)*16;case bu:return Math.floor((n+4)/5)*Math.floor((e+4)/5)*16;case Mu:return Math.floor((n+5)/6)*Math.floor((e+4)/5)*16;case wu:return Math.floor((n+5)/6)*Math.floor((e+5)/6)*16;case Su:return Math.floor((n+7)/8)*Math.floor((e+4)/5)*16;case Eu:return Math.floor((n+7)/8)*Math.floor((e+5)/6)*16;case Tu:return Math.floor((n+7)/8)*Math.floor((e+7)/8)*16;case Au:return Math.floor((n+9)/10)*Math.floor((e+4)/5)*16;case Ru:return Math.floor((n+9)/10)*Math.floor((e+5)/6)*16;case Cu:return Math.floor((n+9)/10)*Math.floor((e+7)/8)*16;case Pu:return Math.floor((n+9)/10)*Math.floor((e+9)/10)*16;case Iu:return Math.floor((n+11)/12)*Math.floor((e+9)/10)*16;case Lu:return Math.floor((n+11)/12)*Math.floor((e+11)/12)*16;case Du:case Nu:case zu:return Math.ceil(n/4)*Math.ceil(e/4)*16;case Fu:case Uu:return Math.ceil(n/4)*Math.ceil(e/4)*8;case Kl:case Ou:return Math.ceil(n/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function jv(n){switch(n){case ai:case Bd:return{byteLength:1,components:1};case Ea:case kd:case wn:return{byteLength:2,components:1};case iu:case su:return{byteLength:2,components:4};case us:case nu:case Yi:return{byteLength:4,components:1};case Hd:case Gd:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"187"}}));typeof window<"u"&&(window.__THREE__?lt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="187");function Bg(){let n=null,e=!1,t=null,i=null;function s(r,o){i=n.requestAnimationFrame(s),t(r,o)}return{start:function(){e!==!0&&t!==null&&n!==null&&(i=n.requestAnimationFrame(s),e=!0)},stop:function(){n!==null&&n.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){n=r}}}function s_(n){let e=new WeakMap;function t(a,l){let c=a.array,h=a.usage,u=c.byteLength,f=n.createBuffer();n.bindBuffer(l,f),n.bufferData(l,c,h),a.onUploadCallback();let d;if(c instanceof Float32Array)d=n.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)d=n.HALF_FLOAT;else if(c instanceof Uint16Array)a.isFloat16BufferAttribute?d=n.HALF_FLOAT:d=n.UNSIGNED_SHORT;else if(c instanceof Int16Array)d=n.SHORT;else if(c instanceof Uint32Array)d=n.UNSIGNED_INT;else if(c instanceof Int32Array)d=n.INT;else if(c instanceof Int8Array)d=n.BYTE;else if(c instanceof Uint8Array)d=n.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)d=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:f,type:d,bytesPerElement:c.BYTES_PER_ELEMENT,version:a.version,size:u}}function i(a,l,c){let h=l.array,u=l.updateRanges;if(n.bindBuffer(c,a),u.length===0)n.bufferSubData(c,0,h);else{u.sort((d,p)=>d.start-p.start);let f=0;for(let d=1;d<u.length;d++){let p=u[f],x=u[d];x.start<=p.start+p.count+1?p.count=Math.max(p.count,x.start+x.count-p.start):(++f,u[f]=x)}u.length=f+1;for(let d=0,p=u.length;d<p;d++){let x=u[d];n.bufferSubData(c,x.start*h.BYTES_PER_ELEMENT,h,x.start,x.count)}l.clearUpdateRanges()}l.onUploadCallback()}function s(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);let l=e.get(a);l&&(n.deleteBuffer(l.buffer),e.delete(a))}function o(a,l){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){let h=e.get(a);(!h||h.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}let c=e.get(a);if(c===void 0)e.set(a,t(a,l));else if(c.version<a.version){if(c.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(c.buffer,a,l),c.version=a.version}}return{get:s,remove:r,update:o}}var r_=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,o_=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,a_=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,l_=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,c_=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,h_=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,u_=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,f_=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,d_=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,p_=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,m_=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,g_=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,x_=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,y_=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,v_=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,__=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,b_=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,M_=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,w_=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,S_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,E_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,T_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,A_=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,R_=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,C_=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,P_=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,I_=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,L_=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,D_=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,N_="gl_FragColor = linearToOutputTexel( gl_FragColor );",z_=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,F_=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,U_=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,O_=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,B_=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,k_=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,H_=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,G_=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,V_=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,W_=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,X_=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,q_=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Y_=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,$_=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Z_=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,J_=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,j_=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Q_=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,K_=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,eb=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,tb=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,nb=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,ib=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,sb=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,rb=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,ob=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,ab=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,lb=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,cb=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,hb=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,ub=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,fb=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,db=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,pb=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,mb=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,gb=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,xb=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,yb=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,vb=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,_b=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,bb=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Mb=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,wb=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Sb=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Eb=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Tb=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,Ab=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Rb=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Cb=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Pb=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Ib=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Lb=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Db=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,Nb=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,zb=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,Fb=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Ub=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Ob=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Bb=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,kb=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,Hb=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Gb=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Vb=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Wb=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Xb=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,qb=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Yb=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,$b=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Zb=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Jb=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,jb=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Qb=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Kb=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,eM=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,tM=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,nM=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,iM=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,sM=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,rM=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,oM=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,aM=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,lM=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cM=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,hM=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,uM=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,fM=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,dM=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,pM=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,mM=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,gM=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,xM=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,yM=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,vM=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,_M=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,bM=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,MM=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,wM=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,SM=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,EM=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,TM=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,AM=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,RM=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,CM=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,PM=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,IM=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,LM=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,DM=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,NM=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,zM=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,FM=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,UM=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,xt={alphahash_fragment:r_,alphahash_pars_fragment:o_,alphamap_fragment:a_,alphamap_pars_fragment:l_,alphatest_fragment:c_,alphatest_pars_fragment:h_,aomap_fragment:u_,aomap_pars_fragment:f_,batching_pars_vertex:d_,batching_vertex:p_,begin_vertex:m_,beginnormal_vertex:g_,bsdfs:x_,iridescence_fragment:y_,bumpmap_pars_fragment:v_,clipping_planes_fragment:__,clipping_planes_pars_fragment:b_,clipping_planes_pars_vertex:M_,clipping_planes_vertex:w_,color_fragment:S_,color_pars_fragment:E_,color_pars_vertex:T_,color_vertex:A_,common:R_,defaultnormal_vertex:C_,displacementmap_pars_vertex:P_,displacementmap_vertex:I_,emissivemap_fragment:L_,emissivemap_pars_fragment:D_,colorspace_fragment:N_,colorspace_pars_fragment:z_,envmap_fragment:F_,envmap_common_pars_fragment:U_,envmap_pars_fragment:O_,envmap_pars_vertex:B_,envmap_physical_pars_fragment:J_,envmap_vertex:k_,fog_vertex:H_,fog_pars_vertex:G_,fog_fragment:V_,fog_pars_fragment:W_,gradientmap_pars_fragment:X_,lightmap_pars_fragment:q_,lights_lambert_fragment:Y_,lights_lambert_pars_fragment:$_,lights_pars_begin:Z_,lights_toon_fragment:j_,lights_toon_pars_fragment:Q_,lights_phong_fragment:K_,lights_phong_pars_fragment:eb,lights_physical_fragment:tb,lights_physical_pars_fragment:nb,lights_fragment_begin:ib,lights_fragment_maps:sb,lights_fragment_end:rb,lightprobes_pars_fragment:ob,logdepthbuf_fragment:ab,logdepthbuf_pars_fragment:lb,logdepthbuf_pars_vertex:cb,logdepthbuf_vertex:hb,map_fragment:ub,map_pars_fragment:fb,map_particle_fragment:db,map_particle_pars_fragment:pb,metalnessmap_fragment:mb,metalnessmap_pars_fragment:gb,morphinstance_vertex:xb,morphcolor_vertex:yb,morphnormal_vertex:vb,morphtarget_pars_vertex:_b,morphtarget_vertex:bb,normal_fragment_begin:Mb,normal_fragment_maps:wb,normal_pars_fragment:Sb,normal_pars_vertex:Eb,normal_vertex:Tb,normalmap_pars_fragment:Ab,clearcoat_normal_fragment_begin:Rb,clearcoat_normal_fragment_maps:Cb,clearcoat_pars_fragment:Pb,iridescence_pars_fragment:Ib,opaque_fragment:Lb,packing:Db,premultiplied_alpha_fragment:Nb,project_vertex:zb,dithering_fragment:Fb,dithering_pars_fragment:Ub,roughnessmap_fragment:Ob,roughnessmap_pars_fragment:Bb,shadowmap_pars_fragment:kb,shadowmap_pars_vertex:Hb,shadowmap_vertex:Gb,shadowmask_pars_fragment:Vb,skinbase_vertex:Wb,skinning_pars_vertex:Xb,skinning_vertex:qb,skinnormal_vertex:Yb,specularmap_fragment:$b,specularmap_pars_fragment:Zb,tonemapping_fragment:Jb,tonemapping_pars_fragment:jb,transmission_fragment:Qb,transmission_pars_fragment:Kb,uv_pars_fragment:eM,uv_pars_vertex:tM,uv_vertex:nM,worldpos_vertex:iM,background_vert:sM,background_frag:rM,backgroundCube_vert:oM,backgroundCube_frag:aM,cube_vert:lM,cube_frag:cM,depth_vert:hM,depth_frag:uM,distance_vert:fM,distance_frag:dM,equirect_vert:pM,equirect_frag:mM,linedashed_vert:gM,linedashed_frag:xM,meshbasic_vert:yM,meshbasic_frag:vM,meshlambert_vert:_M,meshlambert_frag:bM,meshmatcap_vert:MM,meshmatcap_frag:wM,meshnormal_vert:SM,meshnormal_frag:EM,meshphong_vert:TM,meshphong_frag:AM,meshphysical_vert:RM,meshphysical_frag:CM,meshtoon_vert:PM,meshtoon_frag:IM,points_vert:LM,points_frag:DM,shadow_vert:NM,shadow_frag:zM,sprite_vert:FM,sprite_frag:UM},ze={common:{diffuse:{value:new ye(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new ut},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new ut}},envmap:{envMap:{value:null},envMapRotation:{value:new ut},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new ut}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new ut}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new ut},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new ut},normalScale:{value:new ae(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new ut},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new ut}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new ut}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new ut}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new ye(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new ye(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0},uvTransform:{value:new ut}},sprite:{diffuse:{value:new ye(16777215)},opacity:{value:1},center:{value:new ae(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new ut},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0}}},Ts={basic:{uniforms:li([ze.common,ze.specularmap,ze.envmap,ze.aomap,ze.lightmap,ze.fog]),vertexShader:xt.meshbasic_vert,fragmentShader:xt.meshbasic_frag},lambert:{uniforms:li([ze.common,ze.specularmap,ze.envmap,ze.aomap,ze.lightmap,ze.emissivemap,ze.bumpmap,ze.normalmap,ze.displacementmap,ze.fog,ze.lights,{emissive:{value:new ye(0)},envMapIntensity:{value:1}}]),vertexShader:xt.meshlambert_vert,fragmentShader:xt.meshlambert_frag},phong:{uniforms:li([ze.common,ze.specularmap,ze.envmap,ze.aomap,ze.lightmap,ze.emissivemap,ze.bumpmap,ze.normalmap,ze.displacementmap,ze.fog,ze.lights,{emissive:{value:new ye(0)},specular:{value:new ye(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:xt.meshphong_vert,fragmentShader:xt.meshphong_frag},standard:{uniforms:li([ze.common,ze.envmap,ze.aomap,ze.lightmap,ze.emissivemap,ze.bumpmap,ze.normalmap,ze.displacementmap,ze.roughnessmap,ze.metalnessmap,ze.fog,ze.lights,{emissive:{value:new ye(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:xt.meshphysical_vert,fragmentShader:xt.meshphysical_frag},toon:{uniforms:li([ze.common,ze.aomap,ze.lightmap,ze.emissivemap,ze.bumpmap,ze.normalmap,ze.displacementmap,ze.gradientmap,ze.fog,ze.lights,{emissive:{value:new ye(0)}}]),vertexShader:xt.meshtoon_vert,fragmentShader:xt.meshtoon_frag},matcap:{uniforms:li([ze.common,ze.bumpmap,ze.normalmap,ze.displacementmap,ze.fog,{matcap:{value:null}}]),vertexShader:xt.meshmatcap_vert,fragmentShader:xt.meshmatcap_frag},points:{uniforms:li([ze.points,ze.fog]),vertexShader:xt.points_vert,fragmentShader:xt.points_frag},dashed:{uniforms:li([ze.common,ze.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:xt.linedashed_vert,fragmentShader:xt.linedashed_frag},depth:{uniforms:li([ze.common,ze.displacementmap]),vertexShader:xt.depth_vert,fragmentShader:xt.depth_frag},normal:{uniforms:li([ze.common,ze.bumpmap,ze.normalmap,ze.displacementmap,{opacity:{value:1}}]),vertexShader:xt.meshnormal_vert,fragmentShader:xt.meshnormal_frag},sprite:{uniforms:li([ze.sprite,ze.fog]),vertexShader:xt.sprite_vert,fragmentShader:xt.sprite_frag},background:{uniforms:{uvTransform:{value:new ut},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:xt.background_vert,fragmentShader:xt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new ut}},vertexShader:xt.backgroundCube_vert,fragmentShader:xt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:xt.cube_vert,fragmentShader:xt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:xt.equirect_vert,fragmentShader:xt.equirect_frag},distance:{uniforms:li([ze.common,ze.displacementmap,{referencePosition:{value:new D},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:xt.distance_vert,fragmentShader:xt.distance_frag},shadow:{uniforms:li([ze.lights,ze.fog,{color:{value:new ye(0)},opacity:{value:1}}]),vertexShader:xt.shadow_vert,fragmentShader:xt.shadow_frag}};Ts.physical={uniforms:li([Ts.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new ut},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new ut},clearcoatNormalScale:{value:new ae(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new ut},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new ut},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new ut},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new ut},sheen:{value:0},sheenColor:{value:new ye(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new ut},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new ut},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new ut},transmissionSamplerSize:{value:new ae},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new ut},attenuationDistance:{value:0},attenuationColor:{value:new ye(0)},specularColor:{value:new ye(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new ut},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new ut},anisotropyVector:{value:new ae},anisotropyMap:{value:null},anisotropyMapTransform:{value:new ut}}]),vertexShader:xt.meshphysical_vert,fragmentShader:xt.meshphysical_frag};var ku={r:0,b:0,g:0},OM=new _t,kg=new ut;kg.set(-1,0,0,0,1,0,0,0,1);function BM(n,e,t,i,s,r){let o=new ye(0),a=s===!0?0:1,l,c,h=null,u=0,f=null;function d(_){let v=_.isScene===!0?_.background:null;if(v&&v.isTexture){let y=_.backgroundBlurriness>0;v=e.get(v,y)}return v}function p(_){let v=!1,y=d(_);y===null?m(o,a):y&&y.isColor&&(m(y,1),v=!0);let S=n.xr.getEnvironmentBlendMode();S==="additive"?t.buffers.color.setClear(0,0,0,1,r):S==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(n.autoClear||v)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function x(_,v){let y=d(v);y&&y.isCubeTexture?(c===void 0&&(c=new Dt(new qi(1,1,1),new dn({name:"BackgroundCubeMaterial",uniforms:_o(Ts.backgroundCube.uniforms),vertexShader:Ts.backgroundCube.vertexShader,fragmentShader:Ts.backgroundCube.fragmentShader,side:Pn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(S,M,b){this.matrixWorld.copyPosition(b.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=y,c.material.uniforms.backgroundBlurriness.value=v.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=v.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(OM.makeRotationFromEuler(v.backgroundRotation)).transpose(),y.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(kg),c.material.toneMapped=At.getTransfer(y.colorSpace)!==kt,(h!==y||u!==y.version||f!==n.toneMapping)&&(c.material.needsUpdate=!0,h=y,u=y.version,f=n.toneMapping),c.layers.enableAll(),_.unshift(c,c.geometry,c.material,0,0,null)):y&&y.isTexture&&(l===void 0&&(l=new Dt(new oi(2,2),new dn({name:"BackgroundMaterial",uniforms:_o(Ts.background.uniforms),vertexShader:Ts.background.vertexShader,fragmentShader:Ts.background.fragmentShader,side:Rr,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=y,l.material.uniforms.backgroundIntensity.value=v.backgroundIntensity,l.material.toneMapped=At.getTransfer(y.colorSpace)!==kt,y.matrixAutoUpdate===!0&&y.updateMatrix(),l.material.uniforms.uvTransform.value.copy(y.matrix),(h!==y||u!==y.version||f!==n.toneMapping)&&(l.material.needsUpdate=!0,h=y,u=y.version,f=n.toneMapping),l.layers.enableAll(),_.unshift(l,l.geometry,l.material,0,0,null))}function m(_,v){_.getRGB(ku,ep(n)),t.buffers.color.setClear(ku.r,ku.g,ku.b,v,r)}function g(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return o},setClearColor:function(_,v=1){o.set(_),a=v,m(o,a)},getClearAlpha:function(){return a},setClearAlpha:function(_){a=_,m(o,a)},render:p,addToRenderList:x,dispose:g}}function kM(n,e){let t=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},s=f(null),r=s,o=!1;function a(L,T,R,P,F){let H=!1,B=u(L,P,R,T);r!==B&&(r=B,c(r.object)),H=d(L,P,R,F),H&&p(L,P,R,F),F!==null&&e.update(F,n.ELEMENT_ARRAY_BUFFER),(H||o)&&(o=!1,y(L,T,R,P),F!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,e.get(F).buffer))}function l(){return n.createVertexArray()}function c(L){return n.bindVertexArray(L)}function h(L){return n.deleteVertexArray(L)}function u(L,T,R,P){let F=P.wireframe===!0,H=i[T.id];H===void 0&&(H={},i[T.id]=H);let B=L.isInstancedMesh===!0?L.id:0,Q=H[B];Q===void 0&&(Q={},H[B]=Q);let Z=Q[R.id];Z===void 0&&(Z={},Q[R.id]=Z);let ee=Z[F];return ee===void 0&&(ee=f(l()),Z[F]=ee),ee}function f(L){let T=[],R=[],P=[];for(let F=0;F<t;F++)T[F]=0,R[F]=0,P[F]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:T,enabledAttributes:R,attributeDivisors:P,object:L,attributes:{},index:null}}function d(L,T,R,P){let F=r.attributes,H=T.attributes,B=0,Q=R.getAttributes();for(let Z in Q)if(Q[Z].location>=0){let re=F[Z],ve=H[Z];if(ve===void 0&&(Z==="instanceMatrix"&&L.instanceMatrix&&(ve=L.instanceMatrix),Z==="instanceColor"&&L.instanceColor&&(ve=L.instanceColor)),re===void 0||re.attribute!==ve||ve&&re.data!==ve.data)return!0;B++}return r.attributesNum!==B||r.index!==P}function p(L,T,R,P){let F={},H=T.attributes,B=0,Q=R.getAttributes();for(let Z in Q)if(Q[Z].location>=0){let re=H[Z];re===void 0&&(Z==="instanceMatrix"&&L.instanceMatrix&&(re=L.instanceMatrix),Z==="instanceColor"&&L.instanceColor&&(re=L.instanceColor));let ve={};ve.attribute=re,re&&re.data&&(ve.data=re.data),F[Z]=ve,B++}r.attributes=F,r.attributesNum=B,r.index=P}function x(){let L=r.newAttributes;for(let T=0,R=L.length;T<R;T++)L[T]=0}function m(L){g(L,0)}function g(L,T){let R=r.newAttributes,P=r.enabledAttributes,F=r.attributeDivisors;R[L]=1,P[L]===0&&(n.enableVertexAttribArray(L),P[L]=1),F[L]!==T&&(n.vertexAttribDivisor(L,T),F[L]=T)}function _(){let L=r.newAttributes,T=r.enabledAttributes;for(let R=0,P=T.length;R<P;R++)T[R]!==L[R]&&(n.disableVertexAttribArray(R),T[R]=0)}function v(L,T,R,P,F,H,B){B===!0?n.vertexAttribIPointer(L,T,R,F,H):n.vertexAttribPointer(L,T,R,P,F,H)}function y(L,T,R,P){x();let F=P.attributes,H=R.getAttributes(),B=T.defaultAttributeValues;for(let Q in H){let Z=H[Q];if(Z.location>=0){let ee=F[Q];if(ee===void 0&&(Q==="instanceMatrix"&&L.instanceMatrix&&(ee=L.instanceMatrix),Q==="instanceColor"&&L.instanceColor&&(ee=L.instanceColor)),ee!==void 0){let re=ee.normalized,ve=ee.itemSize,Ne=e.get(ee);if(Ne===void 0)continue;let K=Ne.buffer,_e=Ne.type,He=Ne.bytesPerElement,Je=_e===n.INT||_e===n.UNSIGNED_INT||ee.gpuType===nu;if(ee.isInterleavedBufferAttribute){let de=ee.data,qe=de.isInterleavedBuffer===!0?de.stride:de.itemSize,Xt=ee.offset;if(de.isInstancedInterleavedBuffer||de.isInstancedBufferAttribute){for(let et=0;et<Z.locationSize;et++)g(Z.location+et,de.meshPerAttribute);L.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=de.meshPerAttribute*de.count)}else for(let et=0;et<Z.locationSize;et++)m(Z.location+et);n.bindBuffer(n.ARRAY_BUFFER,K);for(let et=0;et<Z.locationSize;et++)v(Z.location+et,ve/Z.locationSize,_e,re,qe*He,(Xt+ve/Z.locationSize*et)*He,Je)}else{if(ee.isInstancedBufferAttribute){for(let de=0;de<Z.locationSize;de++)g(Z.location+de,ee.meshPerAttribute);L.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=ee.meshPerAttribute*ee.count)}else for(let de=0;de<Z.locationSize;de++)m(Z.location+de);n.bindBuffer(n.ARRAY_BUFFER,K);for(let de=0;de<Z.locationSize;de++)v(Z.location+de,ve/Z.locationSize,_e,re,ve*He,ve/Z.locationSize*de*He,Je)}}else if(B!==void 0){let re=B[Q];if(re!==void 0)switch(re.length){case 2:n.vertexAttrib2fv(Z.location,re);break;case 3:n.vertexAttrib3fv(Z.location,re);break;case 4:n.vertexAttrib4fv(Z.location,re);break;default:n.vertexAttrib1fv(Z.location,re)}}}}_()}function S(){E();for(let L in i){let T=i[L];for(let R in T){let P=T[R];for(let F in P){let H=P[F];for(let B in H)h(H[B].object),delete H[B];delete P[F]}}delete i[L]}}function M(L){if(i[L.id]===void 0)return;let T=i[L.id];for(let R in T){let P=T[R];for(let F in P){let H=P[F];for(let B in H)h(H[B].object),delete H[B];delete P[F]}}delete i[L.id]}function b(L){for(let T in i){let R=i[T];for(let P in R){let F=R[P];if(F[L.id]===void 0)continue;let H=F[L.id];for(let B in H)h(H[B].object),delete H[B];delete F[L.id]}}}function w(L){for(let T in i){let R=i[T],P=L.isInstancedMesh===!0?L.id:0,F=R[P];if(F!==void 0){for(let H in F){let B=F[H];for(let Q in B)h(B[Q].object),delete B[Q];delete F[H]}delete R[P],Object.keys(R).length===0&&delete i[T]}}}function E(){C(),o=!0,r!==s&&(r=s,c(r.object))}function C(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:E,resetDefaultState:C,dispose:S,releaseStatesOfGeometry:M,releaseStatesOfObject:w,releaseStatesOfProgram:b,initAttributes:x,enableAttribute:m,disableUnusedAttributes:_}}function HM(n,e,t){let i;function s(l){i=l}function r(l,c){n.drawArrays(i,l,c),t.update(c,i,1)}function o(l,c,h){h!==0&&(n.drawArraysInstanced(i,l,c,h),t.update(c,i,h))}function a(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let f=0;for(let d=0;d<h;d++)f+=c[d];t.update(f,i,1)}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a}function GM(n,e,t,i){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let b=e.get("EXT_texture_filter_anisotropic");s=n.getParameter(b.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(b){return!(b!==fs&&i.convert(b)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(b){let w=b===wn&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(b!==ai&&b!==Yi&&!w&&i.convert(b)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE))}function l(b){if(b==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";b="mediump"}return b==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(lt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),f=t.logarithmicDepthBuffer===!0&&u===!1;t.reversedDepthBuffer===!0&&u===!1&&lt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&u===!0&&lt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let d=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),p=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=n.getParameter(n.MAX_TEXTURE_SIZE),m=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),g=n.getParameter(n.MAX_VERTEX_ATTRIBS),_=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),v=n.getParameter(n.MAX_VARYING_VECTORS),y=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),S=n.getParameter(n.MAX_SAMPLES),M=n.getParameter(n.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:f,reversedDepthBuffer:u,maxTextures:d,maxVertexTextures:p,maxTextureSize:x,maxCubemapSize:m,maxAttributes:g,maxVertexUniforms:_,maxVaryings:v,maxFragmentUniforms:y,maxSamples:S,samples:M}}function VM(n){let e=this,t=null,i=0,s=!1,r=!1,o=new Ui,a=new ut,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,f){let d=u.length!==0||f||i!==0||s;return s=f,i=u.length,d},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,f){t=h(u,f,0)},this.setState=function(u,f,d){let p=u.clippingPlanes,x=u.clipIntersection,m=u.clipShadows,g=n.get(u);if(!s||p===null||p.length===0||r&&!m)r?h(null):c();else{let _=r?0:i,v=_*4,y=g.clippingState||null;l.value=y,y=h(p,f,v,d);for(let S=0;S!==v;++S)y[S]=t[S];g.clippingState=y,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=_}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function h(u,f,d,p){let x=u!==null?u.length:0,m=null;if(x!==0){if(m=l.value,p!==!0||m===null){let g=d+x*4,_=f.matrixWorldInverse;a.getNormalMatrix(_),(m===null||m.length<g)&&(m=new Float32Array(g));for(let v=0,y=d;v!==x;++v,y+=4)o.copy(u[v]).applyMatrix4(_,a),o.normal.toArray(m,y),m[y+3]=o.constant}l.value=m,l.needsUpdate=!0}return e.numPlanes=x,e.numIntersection=0,m}}var nc=class extends hn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},s=[i,i,i,i,i,i];this.texture=new wl(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new qi(5,5,5),r=new dn({name:"CubemapFromEquirect",uniforms:_o(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:Pn,blending:$s});r.uniforms.tEquirect.value=t;let o=new Dt(s,r),a=t.minFilter;return t.minFilter===js&&(t.minFilter=gi),new _a(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,i=!0,s=!0){let r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,i,s);e.setRenderTarget(r)}},yg=256,WM=3,XM=20,Hg=256,Gg=16,qM=3,YM=new D,$M=new ye,Ra=class n{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new _a(1,10,null),this._boxMesh=new Dt(new qi(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,i=.1,s=100,r={}){let{size:o=256,position:a=YM}=r,l=this._renderer;this._setSize(o);let c=this._allocateTarget(),h=this._getSourceTarget(!0);t>0&&(h.texture.mipmapsAutoUpdate=!1);let u=l.autoClear,f=l.autoClearColor,d=l.autoClearDepth,p=l.autoClearStencil,x=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,x===null&&(e.background=l.getClearColor($M));let m=new _a(i,s,h);return m.position.copy(a),m.update(l,e),l.autoClear=u,l.autoClearColor=f,l.autoClearDepth=d,l.autoClearStencil=p,e.background=x,t>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=bg(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=_g(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(yg,jd(e))}_fromTexture(e,t){e.mapping===go||e.mapping===Sa?this._setSize(e.image.length===0?yg:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let i=t||this._allocateTarget();return this._textureToCubemap(e),this._applyPMREM(i),i}_allocateTarget(){let e=this._cubeSize,t=vg(e,!1,!1),i=Math.log2(e)-WM;for(let s=0;s<=i;s++)t.texture.mipmaps.push({width:e>>s,height:e>>s});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==t||e&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=vg(t,!0,e)),this._sourceTarget}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(e,t,i){let s=this._boxMesh,r=this._cubeCamera;s.material=i,r.renderTarget=e,r.activeMipmapLevel=t;let o=e.width>>t;e.viewport.set(0,0,o,o),r.update(this._renderer,s),e.viewport.set(0,0,e.width,e.height)}_textureToCubemap(e){let t;e.mapping===go||e.mapping===Sa?(this._cubemapMaterial===null&&(this._cubemapMaterial=bg()),t=this._cubemapMaterial,t.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=_g()),t=this._equirectMaterial),t.uniforms.envMap.value=e,this._renderCube(this._getSourceTarget(),0,t)}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=ZM(),this._integrationMaterial=JM());let t=this._cubeSize,i=e.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/Gg);for(let o=0;o<=i;o++){let a=n.lodToRoughness(o,i);if(o>i-qM)r.roughness.value=a,this._renderCube(e,o,this._integrationMaterial);else{let l=a>0?Math.log2(t)+.5*Math.log2(6/(Hg*Math.pow(a,4)))+.5:0;s.roughness.value=a,s.lodBias.value=l,this._renderCube(e,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=jM());let i=this._blurMaterial,s=i.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._renderCube(e,0,i),s.envMap.value=e.texture,this._renderCube(r,0,i)}};function vg(n,e,t){return new nc(n,{minFilter:js,generateMipmaps:e,type:wn,colorSpace:gl,depthBuffer:t})}function ic(n,e,t){return new dn({name:n,uniforms:e,vertexShader:xt.cube_vert,fragmentShader:t,side:Pn,blending:$s,depthTest:!1,depthWrite:!1})}function ZM(){return ic("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Hg}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function JM(){return ic("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:Gg}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function jM(){return ic("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${XM}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function _g(){return ic("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function bg(){return ic("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function QM(n){let e=new WeakMap,t=new WeakMap,i=null;function s(f,d=!1){return f==null?null:d?o(f):r(f)}function r(f){if(f&&f.isTexture){let d=f.mapping;if(d===Kh||d===eu)if(e.has(f)){let p=e.get(f).texture;return a(p,f.mapping)}else{let p=f.image;if(p&&p.height>0){let x=new nc(p.height);return x.fromEquirectangularTexture(n,f),e.set(f,x),f.addEventListener("dispose",c),a(x.texture,f.mapping)}else return null}}return f}function o(f){if(f&&f.isTexture&&f.isPMREMTexture!==!0){let d=f.mapping,p=d===Kh||d===eu,x=d===go||d===Sa;if(p||x){let m=t.get(f),g=m!==void 0?m.texture.pmremVersion:0;if(f.isRenderTargetTexture&&f.pmremVersion!==g)return i===null&&(i=new Ra(n)),m=p?i.fromEquirectangular(f,m):i.fromCubemap(f,m),m.texture.pmremVersion=f.pmremVersion,t.set(f,m),m.texture;if(m!==void 0)return m.texture;{let _=f.image;return p&&_&&_.height>0||x&&_&&l(_)?(i===null&&(i=new Ra(n)),m=p?i.fromEquirectangular(f):i.fromCubemap(f),m.texture.pmremVersion=f.pmremVersion,t.set(f,m),f.addEventListener("dispose",h),m.texture):null}}}return f}function a(f,d){return d===Kh?f.mapping=go:d===eu&&(f.mapping=Sa),f}function l(f){let d=0,p=6;for(let x=0;x<p;x++)f[x]!==void 0&&d++;return d===p}function c(f){let d=f.target;d.removeEventListener("dispose",c);let p=e.get(d);p!==void 0&&(e.delete(d),p.dispose())}function h(f){let d=f.target;d.removeEventListener("dispose",h);let p=t.get(d);p!==void 0&&(t.delete(d),p.dispose())}function u(){e=new WeakMap,t=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:s,dispose:u}}function KM(n){let e={};function t(i){if(e[i]!==void 0)return e[i];let s=n.getExtension(i);return e[i]=s,s}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){let s=t(i);return s===null&&no("WebGLRenderer: "+i+" extension not supported."),s}}}function ew(n,e,t,i){let s={},r=new WeakMap,o=new FinalizationRegistry(p=>delete s[p]);function a(p){l(p.target)}function l(p){p.index!==null&&e.remove(p.index);for(let m in p.attributes)e.remove(p.attributes[m]);p.removeEventListener("dispose",a),delete s[p.id],o.unregister(p);let x=r.get(p);x&&(e.remove(x),r.delete(p)),i.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,t.memory.geometries--}function c(p,x){return s[x.id]!==void 0||(x.addEventListener("dispose",a),s[x.id]=new WeakRef(x),o.register(x,x.id,x),t.memory.geometries++),x}function h(p){let x=p.attributes;for(let m in x)e.update(x[m],n.ARRAY_BUFFER)}function u(p){let x=p.index,m=p.attributes.position,g=0;if(m===void 0)return;let _=x!==null?x.array.length:m.array.length/3-1,v=m.count>=65535?bl:_l,y=new v(Math.ceil(_/3)*6,1),S=y.array;if(x!==null){let b=x.array;g=x.version;for(let w=0,E=0;w<_;w+=3){let C=b[w+0],L=b[w+1],T=b[w+2];S[E++]=C,S[E++]=L,S[E++]=L,S[E++]=T,S[E++]=T,S[E++]=C}}else{g=m.version;for(let b=0,w=0;b<_;b+=3){let E=b+0,C=b+1,L=b+2;S[w++]=E,S[w++]=C,S[w++]=C,S[w++]=L,S[w++]=L,S[w++]=E}}y.version=g;let M=r.get(p);M&&e.remove(M),r.set(p,y)}function f(p){let x=r.get(p);if(x){let m=p.index;m!==null&&x.version<m.version&&u(p)}else u(p);return r.get(p)}function d(){for(let p in s){let x=s[p].deref();x!==void 0&&l(x)}}return{get:c,update:h,getWireframeAttribute:f,dispose:d}}function tw(n,e,t){let i;function s(u){i=u}let r,o;function a(u){r=u.type,o=u.bytesPerElement}function l(u,f){n.drawElements(i,f,r,u*o),t.update(f,i,1)}function c(u,f,d){d!==0&&(n.drawElementsInstanced(i,f,r,u*o,d),t.update(f,i,d))}function h(u,f,d){if(d===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,f,0,r,u,0,d);let x=0;for(let m=0;m<d;m++)x+=f[m];t.update(x,i,1)}this.setMode=s,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function nw(n){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,o,a){switch(t.calls++,o){case n.TRIANGLES:t.triangles+=a*(r/3);break;case n.LINES:t.lines+=a*(r/2);break;case n.LINE_STRIP:t.lines+=a*(r-1);break;case n.LINE_LOOP:t.lines+=a*r;break;case n.POINTS:t.points+=a*r;break;default:ht("WebGLInfo: Unknown draw mode:",o);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:i}}function iw(n,e,t){let i=new WeakMap,s=new an;function r(o,a,l){let c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,u=h!==void 0?h.length:0,f=i.get(a);if(f===void 0||f.count!==u){let E=function(){b.dispose(),i.delete(a),a.removeEventListener("dispose",E)};f!==void 0&&f.texture.dispose();let d=a.morphAttributes.position!==void 0,p=a.morphAttributes.normal!==void 0,x=a.morphAttributes.color!==void 0,m=a.morphAttributes.position||[],g=a.morphAttributes.normal||[],_=a.morphAttributes.color||[],v=0;d===!0&&(v=1),p===!0&&(v=2),x===!0&&(v=3);let y=a.attributes.position.count*v,S=1;y>e.maxTextureSize&&(S=Math.ceil(y/e.maxTextureSize),y=e.maxTextureSize);let M=new Float32Array(y*S*4*u),b=new yl(M,y,S,u);b.type=Yi,b.needsUpdate=!0;let w=v*4;for(let C=0;C<u;C++){let L=m[C],T=g[C],R=_[C],P=y*S*4*C;for(let F=0;F<L.count;F++){let H=F*w;d===!0&&(s.fromBufferAttribute(L,F),M[P+H+0]=s.x,M[P+H+1]=s.y,M[P+H+2]=s.z,M[P+H+3]=0),p===!0&&(s.fromBufferAttribute(T,F),M[P+H+4]=s.x,M[P+H+5]=s.y,M[P+H+6]=s.z,M[P+H+7]=0),x===!0&&(s.fromBufferAttribute(R,F),M[P+H+8]=s.x,M[P+H+9]=s.y,M[P+H+10]=s.z,M[P+H+11]=R.itemSize===4?s.w:1)}}f={count:u,texture:b,size:new ae(y,S)},i.set(a,f),a.addEventListener("dispose",E)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(n,"morphTexture",o.morphTexture,t);else{let d=0;for(let x=0;x<c.length;x++)d+=c[x];let p=a.morphTargetsRelative?1:1-d;l.getUniforms().setValue(n,"morphTargetBaseInfluence",p),l.getUniforms().setValue(n,"morphTargetInfluences",c)}l.getUniforms().setValue(n,"morphTargetsTexture",f.texture,t),l.getUniforms().setValue(n,"morphTargetsTextureSize",f.size)}return{update:r}}function sw(n,e,t,i,s){let r=new WeakMap;function o(c){let h=s.render.frame,u=c.geometry,f=e.get(c,u);if(r.get(f)!==h&&(e.update(f),r.set(f,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,n.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,n.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let d=c.skeleton;r.get(d)!==h&&(d.update(),r.set(d,h))}return f}function a(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:o,dispose:a}}var rw={[Hl]:"LINEAR_TONE_MAPPING",[Gl]:"REINHARD_TONE_MAPPING",[Vl]:"CINEON_TONE_MAPPING",[mo]:"ACES_FILMIC_TONE_MAPPING",[Xl]:"AGX_TONE_MAPPING",[ql]:"NEUTRAL_TONE_MAPPING",[Wl]:"CUSTOM_TONE_MAPPING"};function ow(n,e,t,i,s,r){let o=new hn(e,t,{type:n,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),a=null,l=null,c=null,h=new Mt;h.setAttribute("position",new Oe([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new Oe([0,2,0,0,2,0],2));let u=new wr({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new Dt(h,u),d=new Ys(-1,1,1,-1,0,1),p=null,x=null,m=!1,g,_=null,v=[],y=!1;this.setSize=function(S,M){o.setSize(S,M),a!==null&&a.setSize(S,M),l!==null&&l.setSize(S,M);for(let b=0;b<v.length;b++){let w=v[b];w.setSize&&w.setSize(S,M)}},this.setEffects=function(S){v=S,y=v.length>0&&v[0].isRenderPass===!0;let M=o.width,b=o.height;v.length>0&&a===null&&(a=new hn(M,b,{type:wn,depthBuffer:!1,stencilBuffer:!1}),l=new hn(M,b,{type:wn,depthBuffer:!1,stencilBuffer:!1}));let w=s===!0&&v.some(E=>E.needsDepthTexture===!0);w!==(o.depthTexture!==null)&&(w===!0&&c===null&&(c=new Xs(M,b),r===!0&&(c.format=Qs,c.type=xo)),o.dispose(),o.depthTexture=w?c:null,o.resolveDepthBuffer=w,o.storeMultisampledDepthBuffer=w);for(let E=0;E<v.length;E++){let C=v[E];C.setSize&&C.setSize(M,b),w&&C.needsDepthTexture===!0&&C.setDepthTexture&&C.setDepthTexture(c)}},this.begin=function(S,M){if(m||S.toneMapping===Ss&&v.length===0)return!1;if(_=M,M!==null){let b=M.width,w=M.height;(o.width!==b||o.height!==w)&&this.setSize(b,w)}return y===!1&&S.setRenderTarget(o),g=S.toneMapping,S.toneMapping=Ss,!0},this.hasRenderPass=function(){return y},this.end=function(S,M){S.toneMapping=g,m=!0;let b=o,w=a;for(let E=0;E<v.length;E++){let C=v[E];C.enabled!==!1&&(C.render(S,w,b,M),C.needsSwap!==!1&&(b=w,w=w===a?l:a))}if(p!==S.outputColorSpace||x!==S.toneMapping){p=S.outputColorSpace,x=S.toneMapping,u.defines={},At.getTransfer(p)===kt&&(u.defines.SRGB_TRANSFER="");let E=rw[x];E&&(u.defines[E]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=b.texture,S.setRenderTarget(_),S.render(f,d),_=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){o.dispose(),a!==null&&a.dispose(),l!==null&&l.dispose(),h.dispose(),u.dispose()}}var Vg=new si,Wg=new Xs(1,1),Xg=new Sl(1),qg=new yl,Yg=new Ih,$g=new wl,Mg=[],wg=[],Sg=new Float32Array(16),Eg=new Float32Array(9),Tg=new Float32Array(4);function Ca(n,e,t){let i=n[0];if(i<=0||i>0)return n;let s=e*t,r=Mg[s];if(r===void 0&&(r=new Float32Array(s),Mg[s]=r),e!==0){i.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=t,n[o].toArray(r,a)}return r}function In(n,e){if(n.length!==e.length)return!1;for(let t=0,i=n.length;t<i;t++)if(n[t]!==e[t])return!1;return!0}function Ln(n,e){for(let t=0,i=e.length;t<i;t++)n[t]=e[t]}function Vu(n,e){let t=wg[e];t===void 0&&(t=new Int32Array(e),wg[e]=t);for(let i=0;i!==e;++i)t[i]=n.allocateTextureUnit();return t}function aw(n,e){let t=this.cache;t[0]!==e&&(n.uniform1f(this.addr,e),t[0]=e)}function lw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(In(t,e))return;n.uniform2fv(this.addr,e),Ln(t,e)}}function cw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(n.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(In(t,e))return;n.uniform3fv(this.addr,e),Ln(t,e)}}function hw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(In(t,e))return;n.uniform4fv(this.addr,e),Ln(t,e)}}function uw(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(In(t,e))return;n.uniformMatrix2fv(this.addr,!1,e),Ln(t,e)}else{if(In(t,i))return;Tg.set(i),n.uniformMatrix2fv(this.addr,!1,Tg),Ln(t,i)}}function fw(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(In(t,e))return;n.uniformMatrix3fv(this.addr,!1,e),Ln(t,e)}else{if(In(t,i))return;Eg.set(i),n.uniformMatrix3fv(this.addr,!1,Eg),Ln(t,i)}}function dw(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(In(t,e))return;n.uniformMatrix4fv(this.addr,!1,e),Ln(t,e)}else{if(In(t,i))return;Sg.set(i),n.uniformMatrix4fv(this.addr,!1,Sg),Ln(t,i)}}function pw(n,e){let t=this.cache;t[0]!==e&&(n.uniform1i(this.addr,e),t[0]=e)}function mw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(In(t,e))return;n.uniform2iv(this.addr,e),Ln(t,e)}}function gw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(In(t,e))return;n.uniform3iv(this.addr,e),Ln(t,e)}}function xw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(In(t,e))return;n.uniform4iv(this.addr,e),Ln(t,e)}}function yw(n,e){let t=this.cache;t[0]!==e&&(n.uniform1ui(this.addr,e),t[0]=e)}function vw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(In(t,e))return;n.uniform2uiv(this.addr,e),Ln(t,e)}}function _w(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(In(t,e))return;n.uniform3uiv(this.addr,e),Ln(t,e)}}function bw(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(In(t,e))return;n.uniform4uiv(this.addr,e),Ln(t,e)}}function Wu(n){return n.version===0&&(n.compareFunction=Yd,n.needsUpdate=!0),n}function Mw(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_2D_SHADOW?r=Wu(Wg):r=Vg,t.setTexture2D(e||r,s)}function ww(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture3D(e||Yg,s)}function Sw(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_CUBE_SHADOW?r=Wu(Xg):r=$g,t.setTextureCube(e||r,s)}function Ew(n,e,t){let i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture2DArray(e||qg,s)}function Tw(n){switch(n){case 5126:return aw;case 35664:return lw;case 35665:return cw;case 35666:return hw;case 35674:return uw;case 35675:return fw;case 35676:return dw;case 5124:case 35670:return pw;case 35667:case 35671:return mw;case 35668:case 35672:return gw;case 35669:case 35673:return xw;case 5125:return yw;case 36294:return vw;case 36295:return _w;case 36296:return bw;case 35678:case 36198:case 36298:case 36306:case 35682:return Mw;case 35679:case 36299:case 36307:return ww;case 35680:case 36300:case 36308:case 36293:return Sw;case 36289:case 36303:case 36311:case 36292:return Ew}}function Aw(n,e){n.uniform1fv(this.addr,e)}function Rw(n,e){let t=Ca(e,this.size,2);n.uniform2fv(this.addr,t)}function Cw(n,e){let t=Ca(e,this.size,3);n.uniform3fv(this.addr,t)}function Pw(n,e){let t=Ca(e,this.size,4);n.uniform4fv(this.addr,t)}function Iw(n,e){let t=Ca(e,this.size,4);n.uniformMatrix2fv(this.addr,!1,t)}function Lw(n,e){let t=Ca(e,this.size,9);n.uniformMatrix3fv(this.addr,!1,t)}function Dw(n,e){let t=Ca(e,this.size,16);n.uniformMatrix4fv(this.addr,!1,t)}function Nw(n,e){n.uniform1iv(this.addr,e)}function zw(n,e){n.uniform2iv(this.addr,e)}function Fw(n,e){n.uniform3iv(this.addr,e)}function Uw(n,e){n.uniform4iv(this.addr,e)}function Ow(n,e){n.uniform1uiv(this.addr,e)}function Bw(n,e){n.uniform2uiv(this.addr,e)}function kw(n,e){n.uniform3uiv(this.addr,e)}function Hw(n,e){n.uniform4uiv(this.addr,e)}function Gw(n,e,t){let i=this.cache,s=e.length,r=Vu(t,s);In(i,r)||(n.uniform1iv(this.addr,r),Ln(i,r));let o;this.type===n.SAMPLER_2D_SHADOW?o=Wu(Wg):o=Vg;for(let a=0;a!==s;++a)t.setTexture2D(e[a]||o,r[a])}function Vw(n,e,t){let i=this.cache,s=e.length,r=Vu(t,s);In(i,r)||(n.uniform1iv(this.addr,r),Ln(i,r));for(let o=0;o!==s;++o)t.setTexture3D(e[o]||Yg,r[o])}function Ww(n,e,t){let i=this.cache,s=e.length,r=Vu(t,s);In(i,r)||(n.uniform1iv(this.addr,r),Ln(i,r));let o;this.type===n.SAMPLER_CUBE_SHADOW?o=Wu(Xg):o=$g;for(let a=0;a!==s;++a)t.setTextureCube(e[a]||o,r[a])}function Xw(n,e,t){let i=this.cache,s=e.length,r=Vu(t,s);In(i,r)||(n.uniform1iv(this.addr,r),Ln(i,r));for(let o=0;o!==s;++o)t.setTexture2DArray(e[o]||qg,r[o])}function qw(n){switch(n){case 5126:return Aw;case 35664:return Rw;case 35665:return Cw;case 35666:return Pw;case 35674:return Iw;case 35675:return Lw;case 35676:return Dw;case 5124:case 35670:return Nw;case 35667:case 35671:return zw;case 35668:case 35672:return Fw;case 35669:case 35673:return Uw;case 5125:return Ow;case 36294:return Bw;case 36295:return kw;case 36296:return Hw;case 35678:case 36198:case 36298:case 36306:case 35682:return Gw;case 35679:case 36299:case 36307:return Vw;case 35680:case 36300:case 36308:case 36293:return Ww;case 36289:case 36303:case 36311:case 36292:return Xw}}var up=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=Tw(t.type)}},fp=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=qw(t.type)}},dp=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){let s=this.seq;for(let r=0,o=s.length;r!==o;++r){let a=s[r];a.setValue(e,t[a.id],i)}}},cp=/(\w+)(\])?(\[|\.)?/g;function Ag(n,e){n.seq.push(e),n.map[e.id]=e}function Yw(n,e,t){let i=n.name,s=i.length;for(cp.lastIndex=0;;){let r=cp.exec(i),o=cp.lastIndex,a=r[1],l=r[2]==="]",c=r[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===s){Ag(t,c===void 0?new up(a,n,e):new fp(a,n,e));break}else{let u=t.map[a];u===void 0&&(u=new dp(a),Ag(t,u)),t=u}}}var Aa=class{constructor(e,t){this.seq=[],this.map={};let i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let o=0;o<i;++o){let a=e.getActiveUniform(t,o),l=e.getUniformLocation(t,a.name);Yw(a,l,this)}let s=[],r=[];for(let o of this.seq)o.type===e.SAMPLER_2D_SHADOW||o.type===e.SAMPLER_CUBE_SHADOW||o.type===e.SAMPLER_2D_ARRAY_SHADOW?s.push(o):r.push(o);s.length>0&&(this.seq=s.concat(r))}setValue(e,t,i,s){let r=this.map[t];r!==void 0&&r.setValue(e,i,s)}setOptional(e,t,i){let s=t[i];s!==void 0&&this.setValue(e,i,s)}static upload(e,t,i,s){for(let r=0,o=t.length;r!==o;++r){let a=t[r],l=i[a.id];l.needsUpdate!==!1&&a.setValue(e,l.value,s)}}static seqWithValue(e,t){let i=[];for(let s=0,r=e.length;s!==r;++s){let o=e[s];o.id in t&&i.push(o)}return i}};function Rg(n,e,t){let i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),i}var $w=37297,Zw=0;function Jw(n,e){let t=n.split(`
`),i=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let o=s;o<r;o++){let a=o+1;i.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return i.join(`
`)}var Cg=new ut;function jw(n){At._getMatrix(Cg,At.workingColorSpace,n);let e=`mat3( ${Cg.elements.map(t=>t.toFixed(4))} )`;switch(At.getTransfer(n)){case xl:return[e,"LinearTransferOETF"];case kt:return[e,"sRGBTransferOETF"];default:return lt("WebGLProgram: Unsupported color space: ",n),[e,"LinearTransferOETF"]}}function Pg(n,e,t){let i=n.getShaderParameter(e,n.COMPILE_STATUS),r=(n.getShaderInfoLog(e)||"").trim();if(i&&r==="")return"";let o=/ERROR: 0:(\d+)/.exec(r);if(o){let a=parseInt(o[1]);return t.toUpperCase()+`

`+r+`

`+Jw(n.getShaderSource(e),a)}else return r}function Qw(n,e){let t=jw(e);return[`vec4 ${n}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var Kw={[Hl]:"Linear",[Gl]:"Reinhard",[Vl]:"Cineon",[mo]:"ACESFilmic",[Xl]:"AgX",[ql]:"Neutral",[Wl]:"Custom"};function e2(n,e){let t=Kw[e];return t===void 0?(lt("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+n+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+n+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var Hu=new D;function t2(){At.getLuminanceCoefficients(Hu);let n=Hu.x.toFixed(4),e=Hu.y.toFixed(4),t=Hu.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function n2(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(tc).join(`
`)}function i2(n){let e=[];for(let t in n){let i=n[t];i!==!1&&e.push("#define "+t+" "+i)}return e.join(`
`)}function s2(n,e){let t={},i=n.getProgramParameter(e,n.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=n.getActiveAttrib(e,s),o=r.name,a=1;r.type===n.FLOAT_MAT2&&(a=2),r.type===n.FLOAT_MAT3&&(a=3),r.type===n.FLOAT_MAT4&&(a=4),t[o]={type:r.type,location:n.getAttribLocation(e,o),locationSize:a}}return t}function tc(n){return n!==""}function Ig(n,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return n.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function Lg(n,e){return n.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var r2=/^[ \t]*#include +<([\w\d./]+)>/gm;function pp(n){return n.replace(r2,o2)}function o2(n,e){let t=xt[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return pp(t)}var a2=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Dg(n){return n.replace(a2,l2)}function l2(n,e,t,i){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Ng(n){let e=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?e+=`
#define HIGH_PRECISION`:n.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}var c2={[po]:"SHADOWMAP_TYPE_PCF",[ba]:"SHADOWMAP_TYPE_VSM"};function h2(n){return c2[n.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var u2={[Sa]:"ENVMAP_MODE_REFRACTION"};function f2(n){return n.envMap===!1?"ENVMAP_MODE_REFLECTION":u2[n.envMapMode]||"ENVMAP_MODE_REFLECTION"}var d2={[Ud]:"ENVMAP_BLENDING_MULTIPLY",[Ym]:"ENVMAP_BLENDING_MIX",[$m]:"ENVMAP_BLENDING_ADD"};function p2(n){return n.envMap===!1?"ENVMAP_BLENDING_NONE":d2[n.combine]||"ENVMAP_BLENDING_NONE"}function m2(n,e,t,i){let s=n.getContext(),r=t.defines,o=t.vertexShader,a=t.fragmentShader,l=h2(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=f2(t),u=p2(t),f=n2(t),d=i2(r),p=s.createProgram(),x,m,g=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(x=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d].filter(tc).join(`
`),x.length>0&&(x+=`
`),m=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d].filter(tc).join(`
`),m.length>0&&(m+=`
`)):(x=[Ng(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(tc).join(`
`),m=[Ng(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,d,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Ss?"#define TONE_MAPPING":"",t.toneMapping!==Ss?xt.tonemapping_pars_fragment:"",t.toneMapping!==Ss?e2("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",xt.colorspace_pars_fragment,Qw("linearToOutputTexel",t.outputColorSpace),t2(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(tc).join(`
`)),o=pp(o),o=Ig(o,t),o=Lg(o,t),a=pp(a),a=Ig(a,t),a=Lg(a,t),o=Dg(o),a=Dg(a),t.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,x=[f,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,m=["#define varying in",t.glslVersion===$d?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===$d?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let _=g+x+o,v=g+m+a,y=Rg(s,s.VERTEX_SHADER,_),S=Rg(s,s.FRAGMENT_SHADER,v);s.attachShader(p,y),s.attachShader(p,S),t.index0AttributeName!==void 0?s.bindAttribLocation(p,0,t.index0AttributeName):t.hasPositionAttribute===!0&&s.bindAttribLocation(p,0,"position"),s.linkProgram(p);function M(C){if(n.debug.checkShaderErrors){let L=s.getProgramInfoLog(p)||"",T=s.getShaderInfoLog(y)||"",R=s.getShaderInfoLog(S)||"",P=L.trim(),F=T.trim(),H=R.trim(),B=!0,Q=!0;if(s.getProgramParameter(p,s.LINK_STATUS)===!1)if(B=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(s,p,y,S);else{let Z=Pg(s,y,"vertex"),ee=Pg(s,S,"fragment");ht("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(p,s.VALIDATE_STATUS)+`

Material Name: `+C.name+`
Material Type: `+C.type+`

Program Info Log: `+P+`
`+Z+`
`+ee)}else P!==""?lt("WebGLProgram: Program Info Log:",P):(F===""||H==="")&&(Q=!1);Q&&(C.diagnostics={runnable:B,programLog:P,vertexShader:{log:F,prefix:x},fragmentShader:{log:H,prefix:m}})}s.deleteShader(y),s.deleteShader(S),b=new Aa(s,p),w=s2(s,p)}let b;this.getUniforms=function(){return b===void 0&&M(this),b};let w;this.getAttributes=function(){return w===void 0&&M(this),w};let E=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return E===!1&&(E=s.getProgramParameter(p,$w)),E},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(p),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=Zw++,this.cacheKey=e,this.usedTimes=1,this.program=p,this.vertexShader=y,this.fragmentShader=S,this}var g2=0,mp=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,i){let s=this._getShaderCacheForMaterial(e);return s.has(t)===!1&&(s.add(t),t.usedTimes++),s.has(i)===!1&&(s.add(i),i.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){let t=this.shaderCache,i=t.get(e);return i===void 0&&(i=new gp(e),t.set(e,i)),i}},gp=class{constructor(e){this.id=g2++,this.code=e,this.usedTimes=0}};function x2(n){return n===Ir||n===Ql||n===Kl}function y2(n,e,t,i,s,r){let o=new la,a=new mp,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,f={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function d(b){return l.add(b),b===0?"uv":`uv${b}`}function p(b,w,E,C,L,T){let R=C.fog,P=L.geometry,F=b.isMeshStandardMaterial||b.isMeshLambertMaterial||b.isMeshPhongMaterial?C.environment:null,H=b.isMeshStandardMaterial||b.isMeshLambertMaterial&&!b.envMap||b.isMeshPhongMaterial&&!b.envMap,B=e.get(b.envMap||F,H),Q=f[b.type],Z=i.precision;b.precision!==null&&(Z=i.getMaxPrecision(b.precision),Z!==b.precision&&lt("WebGLProgram.getParameters:",b.precision,"not supported, using",Z,"instead."));let ee=P.morphAttributes.position||P.morphAttributes.normal||P.morphAttributes.color,re=ee!==void 0?ee.length:0,ve=0;P.morphAttributes.position!==void 0&&(ve=1),P.morphAttributes.normal!==void 0&&(ve=2),P.morphAttributes.color!==void 0&&(ve=3);let Ne,K,_e,He;if(Q){let Ue=Ts[Q];Ne=Ue.vertexShader,K=Ue.fragmentShader}else{Ne=b.vertexShader,K=b.fragmentShader;let Ue=a.getVertexShaderStage(b),$t=a.getFragmentShaderStage(b);a.update(b,Ue,$t),_e=Ue.id,He=$t.id}let Je=n.getRenderTarget(),de=n.state.buffers.depth.getReversed(),qe=L.isInstancedMesh===!0,Xt=L.isBatchedMesh===!0,et=!!b.map,pt=!!b.matcap,bt=!!B,ue=bt&&B.isPMREMTexture===!0,Ee=!!b.aoMap,Me=!!b.lightMap,Ge=!!b.bumpMap&&b.wireframe===!1,De=!!b.normalMap,vt=!!b.displacementMap,Ke=!!b.emissiveMap,Rt=!!b.metalnessMap,Pt=!!b.roughnessMap,Bt=b.anisotropy>0,V=b.clearcoat>0,vn=b.diffuseRoughness>0,Tt=b.dispersion>0,Kt=b.retroreflectivity>0,Ce=b.iridescence>0,fn=b.sheen>0,rt=b.transmission>0,ft=Bt&&!!b.anisotropyMap,N=V&&!!b.clearcoatMap,A=V&&!!b.clearcoatNormalMap,Y=V&&!!b.clearcoatRoughnessMap,ge=vn&&!!b.diffuseRoughnessMap,he=Ce&&!!b.iridescenceMap,we=Ce&&!!b.iridescenceThicknessMap,Pe=fn&&!!b.sheenColorMap,se=fn&&!!b.sheenRoughnessMap,le=!!b.specularMap,Te=!!b.specularColorMap,k=!!b.specularIntensityMap,ce=rt&&!!b.transmissionMap,ne=rt&&!!b.thicknessMap,Ae=!!b.gradientMap,be=!!b.alphaMap,Se=b.alphaTest>0,tt=!!b.alphaHash,St=!!b.extensions,xe=Ss;b.toneMapped&&(Je===null||Je.isXRRenderTarget===!0)&&(xe=n.toneMapping);let it=ue?B.isCompressedCubeTexture?B.image[0].mipmaps:B.mipmaps:null,wt={shaderID:Q,shaderType:b.type,shaderName:b.name,vertexShader:Ne,fragmentShader:K,defines:b.defines,customVertexShaderID:_e,customFragmentShaderID:He,isRawShaderMaterial:b.isRawShaderMaterial===!0,glslVersion:b.glslVersion,precision:Z,batching:Xt,batchingColor:Xt&&L._colorsTexture!==null,instancing:qe,instancingColor:qe&&L.instanceColor!==null,instancingMorph:qe&&L.morphTexture!==null,outputColorSpace:Je===null?n.outputColorSpace:Je.isXRRenderTarget===!0?Je.texture.colorSpace:At.workingColorSpace,alphaToCoverage:!!b.alphaToCoverage,map:et,matcap:pt,envMap:bt,envMapMode:bt&&B.mapping,envMapPMREM:ue,envMapMaxLod:ue?it.length-1:null,envMapSize:ue?it[0].width:null,aoMap:Ee,lightMap:Me,bumpMap:Ge,normalMap:De,displacementMap:vt,emissiveMap:Ke,normalMapObjectSpace:De&&b.normalMapType===jm,normalMapTangentSpace:De&&b.normalMapType===Bu,packedNormalMap:De&&b.normalMapType===Bu&&x2(b.normalMap.format),metalnessMap:Rt,roughnessMap:Pt,anisotropy:Bt,anisotropyMap:ft,clearcoat:V,clearcoatMap:N,clearcoatNormalMap:A,clearcoatRoughnessMap:Y,diffuseRoughness:vn,diffuseRoughnessMap:ge,dispersion:Tt,retroreflection:Kt,iridescence:Ce,iridescenceMap:he,iridescenceThicknessMap:we,sheen:fn,sheenColorMap:Pe,sheenRoughnessMap:se,specularMap:le,specularColorMap:Te,specularIntensityMap:k,transmission:rt,transmissionMap:ce,thicknessMap:ne,gradientMap:Ae,opaque:b.transparent===!1&&b.blending===Ma&&b.alphaToCoverage===!1,alphaMap:be,alphaTest:Se,alphaHash:tt,combine:b.combine,mapUv:et&&d(b.map.channel),aoMapUv:Ee&&d(b.aoMap.channel),lightMapUv:Me&&d(b.lightMap.channel),bumpMapUv:Ge&&d(b.bumpMap.channel),normalMapUv:De&&d(b.normalMap.channel),displacementMapUv:vt&&d(b.displacementMap.channel),emissiveMapUv:Ke&&d(b.emissiveMap.channel),metalnessMapUv:Rt&&d(b.metalnessMap.channel),roughnessMapUv:Pt&&d(b.roughnessMap.channel),anisotropyMapUv:ft&&d(b.anisotropyMap.channel),clearcoatMapUv:N&&d(b.clearcoatMap.channel),clearcoatNormalMapUv:A&&d(b.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Y&&d(b.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:ge&&d(b.diffuseRoughnessMap.channel),iridescenceMapUv:he&&d(b.iridescenceMap.channel),iridescenceThicknessMapUv:we&&d(b.iridescenceThicknessMap.channel),sheenColorMapUv:Pe&&d(b.sheenColorMap.channel),sheenRoughnessMapUv:se&&d(b.sheenRoughnessMap.channel),specularMapUv:le&&d(b.specularMap.channel),specularColorMapUv:Te&&d(b.specularColorMap.channel),specularIntensityMapUv:k&&d(b.specularIntensityMap.channel),transmissionMapUv:ce&&d(b.transmissionMap.channel),thicknessMapUv:ne&&d(b.thicknessMap.channel),alphaMapUv:be&&d(b.alphaMap.channel),vertexTangents:!!P.attributes.tangent&&(De||Bt),vertexNormals:!!P.attributes.normal,vertexColors:b.vertexColors,vertexAlphas:b.vertexColors===!0&&!!P.attributes.color&&P.attributes.color.itemSize===4,pointsUvs:L.isPoints===!0&&!!P.attributes.uv&&(et||be),fog:!!R,useFog:b.fog===!0,fogExp2:!!R&&R.isFogExp2,flatShading:b.wireframe===!1&&(b.flatShading===!0||P.attributes.normal===void 0&&De===!1&&(b.isMeshLambertMaterial||b.isMeshPhongMaterial||b.isMeshStandardMaterial||b.isMeshPhysicalMaterial)),sizeAttenuation:b.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:de,skinning:L.isSkinnedMesh===!0,hasPositionAttribute:P.attributes.position!==void 0,morphTargets:P.morphAttributes.position!==void 0,morphNormals:P.morphAttributes.normal!==void 0,morphColors:P.morphAttributes.color!==void 0,morphTargetsCount:re,morphTextureStride:ve,numSunLights:w.sun.length,numDirLights:w.directional.length,numPointLights:w.point.length,numSpotLights:w.spot.length,numSpotLightMaps:w.spotLightMap.length,numRectAreaLights:w.rectArea.length,numHemiLights:w.hemi.length,numSunLightShadows:w.sunShadowMap.length,numDirLightShadows:w.directionalShadowMap.length,numPointLightShadows:w.pointShadowMap.length,numSpotLightShadows:w.spotShadowMap.length,numSpotLightShadowsWithMaps:w.numSpotLightShadowsWithMaps,numLightProbes:w.numLightProbes,numLightProbeGrids:T.filter(Ue=>Ue.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:b.dithering,shadowMapEnabled:n.shadowMap.enabled&&E.length>0,shadowMapType:n.shadowMap.type,toneMapping:xe,decodeVideoTexture:et&&b.map.isVideoTexture===!0&&At.getTransfer(b.map.colorSpace)===kt,decodeVideoTextureEmissive:Ke&&b.emissiveMap.isVideoTexture===!0&&At.getTransfer(b.emissiveMap.colorSpace)===kt,premultipliedAlpha:b.premultipliedAlpha,doubleSided:b.side===Vn,flipSided:b.side===Pn,useDepthPacking:b.depthPacking>=0,depthPacking:b.depthPacking||0,index0AttributeName:b.index0AttributeName,extensionClipCullDistance:St&&b.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(St&&b.extensions.multiDraw===!0||Xt)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:b.customProgramCacheKey()};return wt.vertexUv1s=l.has(1),wt.vertexUv2s=l.has(2),wt.vertexUv3s=l.has(3),l.clear(),wt}function x(b){let w=[];if(b.shaderID?w.push(b.shaderID):(w.push(b.customVertexShaderID),w.push(b.customFragmentShaderID)),b.defines!==void 0)for(let E in b.defines)w.push(E),w.push(b.defines[E]);return b.isRawShaderMaterial===!1&&(m(w,b),g(w,b),w.push(n.outputColorSpace)),w.push(b.customProgramCacheKey),w.join()}function m(b,w){b.push(w.precision),b.push(w.outputColorSpace),b.push(w.envMapMode),b.push(w.envMapPMREM),b.push(w.envMapMaxLod),b.push(w.envMapSize),b.push(w.mapUv),b.push(w.alphaMapUv),b.push(w.lightMapUv),b.push(w.aoMapUv),b.push(w.bumpMapUv),b.push(w.normalMapUv),b.push(w.displacementMapUv),b.push(w.emissiveMapUv),b.push(w.metalnessMapUv),b.push(w.roughnessMapUv),b.push(w.anisotropyMapUv),b.push(w.clearcoatMapUv),b.push(w.clearcoatNormalMapUv),b.push(w.clearcoatRoughnessMapUv),b.push(w.diffuseRoughnessMapUv),b.push(w.iridescenceMapUv),b.push(w.iridescenceThicknessMapUv),b.push(w.sheenColorMapUv),b.push(w.sheenRoughnessMapUv),b.push(w.specularMapUv),b.push(w.specularColorMapUv),b.push(w.specularIntensityMapUv),b.push(w.transmissionMapUv),b.push(w.thicknessMapUv),b.push(w.combine),b.push(w.fogExp2),b.push(w.sizeAttenuation),b.push(w.morphTargetsCount),b.push(w.numSunLights),b.push(w.numDirLights),b.push(w.numPointLights),b.push(w.numSpotLights),b.push(w.numSpotLightMaps),b.push(w.numHemiLights),b.push(w.numRectAreaLights),b.push(w.numSunLightShadows),b.push(w.numDirLightShadows),b.push(w.numPointLightShadows),b.push(w.numSpotLightShadows),b.push(w.numSpotLightShadowsWithMaps),b.push(w.numLightProbes),b.push(w.numLightProbeGrids),b.push(w.shadowMapType),b.push(w.toneMapping),b.push(w.numClippingPlanes),b.push(w.numClipIntersection),b.push(w.depthPacking)}function g(b,w){o.disableAll(),w.instancing&&o.enable(0),w.instancingColor&&o.enable(1),w.instancingMorph&&o.enable(2),w.matcap&&o.enable(3),w.envMap&&o.enable(4),w.normalMapObjectSpace&&o.enable(5),w.normalMapTangentSpace&&o.enable(6),w.clearcoat&&o.enable(7),w.iridescence&&o.enable(8),w.alphaTest&&o.enable(9),w.vertexColors&&o.enable(10),w.vertexAlphas&&o.enable(11),w.vertexUv1s&&o.enable(12),w.vertexUv2s&&o.enable(13),w.vertexUv3s&&o.enable(14),w.vertexTangents&&o.enable(15),w.anisotropy&&o.enable(16),w.alphaHash&&o.enable(17),w.batching&&o.enable(18),w.dispersion&&o.enable(19),w.retroreflection&&o.enable(24),w.diffuseRoughness&&o.enable(25),w.batchingColor&&o.enable(20),w.gradientMap&&o.enable(21),w.packedNormalMap&&o.enable(22),w.vertexNormals&&o.enable(23),b.push(o.mask),o.disableAll(),w.fog&&o.enable(0),w.useFog&&o.enable(1),w.flatShading&&o.enable(2),w.logarithmicDepthBuffer&&o.enable(3),w.reversedDepthBuffer&&o.enable(4),w.skinning&&o.enable(5),w.morphTargets&&o.enable(6),w.morphNormals&&o.enable(7),w.morphColors&&o.enable(8),w.premultipliedAlpha&&o.enable(9),w.shadowMapEnabled&&o.enable(10),w.doubleSided&&o.enable(11),w.flipSided&&o.enable(12),w.useDepthPacking&&o.enable(13),w.dithering&&o.enable(14),w.transmission&&o.enable(15),w.sheen&&o.enable(16),w.opaque&&o.enable(17),w.pointsUvs&&o.enable(18),w.decodeVideoTexture&&o.enable(19),w.decodeVideoTextureEmissive&&o.enable(20),w.alphaToCoverage&&o.enable(21),w.numLightProbeGrids>0&&o.enable(22),w.hasPositionAttribute&&o.enable(23),b.push(o.mask)}function _(b){let w=f[b.type],E;if(w){let C=Ts[w];E=ds.clone(C.uniforms)}else E=b.uniforms;return E}function v(b,w){let E=h.get(w);return E!==void 0?++E.usedTimes:(E=new m2(n,w,b,s),c.push(E),h.set(w,E)),E}function y(b){if(--b.usedTimes===0){let w=c.indexOf(b);c[w]=c[c.length-1],c.pop(),h.delete(b.cacheKey),b.destroy()}}function S(b){a.remove(b)}function M(){a.dispose()}return{getParameters:p,getProgramCacheKey:x,getUniforms:_,acquireProgram:v,releaseProgram:y,releaseShaderCache:S,programs:c,dispose:M}}function v2(){let n=new WeakMap;function e(o){return n.has(o)}function t(o){let a=n.get(o);return a===void 0&&(a={},n.set(o,a)),a}function i(o){n.delete(o)}function s(o,a,l){n.get(o)[a]=l}function r(){n=new WeakMap}return{has:e,get:t,remove:i,update:s,dispose:r}}function _2(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.material.id!==e.material.id?n.material.id-e.material.id:n.materialVariant!==e.materialVariant?n.materialVariant-e.materialVariant:n.z!==e.z?n.z-e.z:n.id-e.id}function zg(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.z!==e.z?e.z-n.z:n.id-e.id}function Fg(){let n=[],e=0,t=[],i=[],s=[];function r(){e=0,t.length=0,i.length=0,s.length=0}function o(f){let d=0;return f.isInstancedMesh&&(d+=2),f.isSkinnedMesh&&(d+=1),d}function a(f,d,p,x,m,g){let _=n[e];return _===void 0?(_={id:f.id,object:f,geometry:d,material:p,materialVariant:o(f),groupOrder:x,renderOrder:f.renderOrder,z:m,group:g},n[e]=_):(_.id=f.id,_.object=f,_.geometry=d,_.material=p,_.materialVariant=o(f),_.groupOrder=x,_.renderOrder=f.renderOrder,_.z=m,_.group=g),e++,_}function l(f,d,p,x,m,g,_){_.reversedDepth===!0&&(m=-m);let v=a(f,d,p,x,m,g);p.transmission>0?i.push(v):p.transparent===!0?s.push(v):t.push(v)}function c(f,d,p,x,m,g){let _=a(f,d,p,x,m,g);p.transmission>0?i.unshift(_):p.transparent===!0?s.unshift(_):t.unshift(_)}function h(f,d){t.length>1&&t.sort(f||_2),i.length>1&&i.sort(d||zg),s.length>1&&s.sort(d||zg)}function u(){for(let f=e,d=n.length;f<d;f++){let p=n[f];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:t,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:u,sort:h}}function b2(){let n=new WeakMap;function e(i,s){let r=n.get(i),o;return r===void 0?(o=new Fg,n.set(i,[o])):s>=r.length?(o=new Fg,r.push(o)):o=r[s],o}function t(){n=new WeakMap}return{get:e,dispose:t}}function M2(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new D,color:new ye};break;case"SpotLight":t={position:new D,direction:new D,color:new ye,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new D,color:new ye,distance:0,decay:0};break;case"HemisphereLight":t={direction:new D,skyColor:new ye,groundColor:new ye};break;case"RectAreaLight":t={color:new ye,position:new D,halfWidth:new D,halfHeight:new D};break}return n[e.id]=t,t}}}function w2(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ae};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ae};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ae,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[e.id]=t,t}}}var S2=0;function E2(n,e){return(e.castShadow?2:0)-(n.castShadow?2:0)+(e.map?1:0)-(n.map?1:0)}function T2(n){let e=new M2,t=w2(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)i.probe.push(new D);let s=new D,r=new _t,o=new _t;function a(c){let h=0,u=0,f=0;for(let T=0;T<9;T++)i.probe[T].set(0,0,0);let d=0,p=0,x=0,m=0,g=0,_=0,v=0,y=0,S=0,M=0,b=0,w=0,E=0,C=0;c.sort(E2);for(let T=0,R=c.length;T<R;T++){let P=c[T],F=P.color,H=P.intensity,B=P.distance,Q=null;if(P.shadow&&P.shadow.map&&(P.shadow.map.texture.format===Ir?Q=P.shadow.map.texture:Q=P.shadow.map.depthTexture||P.shadow.map.texture),P.isAmbientLight)h+=F.r*H,u+=F.g*H,f+=F.b*H;else if(P.isLightProbe){for(let Z=0;Z<9;Z++)i.probe[Z].addScaledVector(P.sh.coefficients[Z],H);C++}else if(P.isSunLight){let Z=e.get(P);if(Z.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let ee=P.shadow,re=t.get(P);re.shadowIntensity=ee.intensity,re.shadowBias=ee.bias,re.shadowNormalBias=ee.normalBias,re.shadowRadius=ee.radius,re.shadowMapSize.copy(ee.mapSize).multiply(ee.getFrameExtents()),i.sunShadow[p]=re,i.sunShadowMap[p]=Q;let ve=ee.getViewportCount();for(let Ne=0;Ne<ve;Ne++)i.sunShadowMatrix[x+Ne]=ee.getMatrix(Ne),i.sunShadowCascade[x+Ne]=ee._cascadeData[Ne];x+=ve,p++}i.sun[d]=Z,d++}else if(P.isDirectionalLight){let Z=e.get(P);if(Z.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let ee=P.shadow,re=t.get(P);re.shadowIntensity=ee.intensity,re.shadowBias=ee.bias,re.shadowNormalBias=ee.normalBias,re.shadowRadius=ee.radius,re.shadowMapSize=ee.mapSize,i.directionalShadow[m]=re,i.directionalShadowMap[m]=Q,i.directionalShadowMatrix[m]=P.shadow.matrix,S++}i.directional[m]=Z,m++}else if(P.isSpotLight){let Z=e.get(P);Z.position.setFromMatrixPosition(P.matrixWorld),Z.color.copy(F).multiplyScalar(H),Z.distance=B,Z.coneCos=Math.cos(P.angle),Z.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),Z.decay=P.decay,i.spot[_]=Z;let ee=P.shadow;if(P.map&&(i.spotLightMap[w]=P.map,w++,ee.updateMatrices(P),P.castShadow&&E++),i.spotLightMatrix[_]=ee.matrix,P.castShadow){let re=t.get(P);re.shadowIntensity=ee.intensity,re.shadowBias=ee.bias,re.shadowNormalBias=ee.normalBias,re.shadowRadius=ee.radius,re.shadowMapSize=ee.mapSize,i.spotShadow[_]=re,i.spotShadowMap[_]=Q,b++}_++}else if(P.isRectAreaLight){let Z=e.get(P);Z.color.copy(F).multiplyScalar(H),Z.halfWidth.set(P.width*.5,0,0),Z.halfHeight.set(0,P.height*.5,0),i.rectArea[v]=Z,v++}else if(P.isPointLight){let Z=e.get(P);if(Z.color.copy(P.color).multiplyScalar(P.intensity),Z.distance=P.distance,Z.decay=P.decay,P.castShadow){let ee=P.shadow,re=t.get(P);re.shadowIntensity=ee.intensity,re.shadowBias=ee.bias,re.shadowNormalBias=ee.normalBias,re.shadowRadius=ee.radius,re.shadowMapSize=ee.mapSize,re.shadowCameraNear=ee.camera.near,re.shadowCameraFar=ee.camera.far,i.pointShadow[g]=re,i.pointShadowMap[g]=Q,i.pointShadowMatrix[g]=P.shadow.matrix,M++}i.point[g]=Z,g++}else if(P.isHemisphereLight){let Z=e.get(P);Z.skyColor.copy(P.color).multiplyScalar(H),Z.groundColor.copy(P.groundColor).multiplyScalar(H),i.hemi[y]=Z,y++}}v>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=ze.LTC_FLOAT_1,i.rectAreaLTC2=ze.LTC_FLOAT_2):(i.rectAreaLTC1=ze.LTC_HALF_1,i.rectAreaLTC2=ze.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=u,i.ambient[2]=f;let L=i.hash;(L.sunLength!==d||L.directionalLength!==m||L.pointLength!==g||L.spotLength!==_||L.rectAreaLength!==v||L.hemiLength!==y||L.numSunShadows!==p||L.numDirectionalShadows!==S||L.numPointShadows!==M||L.numSpotShadows!==b||L.numSpotMaps!==w||L.numLightProbes!==C)&&(i.sun.length=d,i.directional.length=m,i.spot.length=_,i.rectArea.length=v,i.point.length=g,i.hemi.length=y,i.sunShadow.length=p,i.sunShadowMap.length=p,i.sunShadowMatrix.length=x,i.sunShadowCascade.length=x,i.directionalShadow.length=S,i.directionalShadowMap.length=S,i.directionalShadowMatrix.length=S,i.pointShadow.length=M,i.pointShadowMap.length=M,i.pointShadowMatrix.length=M,i.spotShadow.length=b,i.spotShadowMap.length=b,i.spotLightMatrix.length=b+w-E,i.spotLightMap.length=w,i.numSpotLightShadowsWithMaps=E,i.numLightProbes=C,L.sunLength=d,L.directionalLength=m,L.pointLength=g,L.spotLength=_,L.rectAreaLength=v,L.hemiLength=y,L.numSunShadows=p,L.numDirectionalShadows=S,L.numPointShadows=M,L.numSpotShadows=b,L.numSpotMaps=w,L.numLightProbes=C,i.version=S2++)}function l(c,h){let u=0,f=0,d=0,p=0,x=0,m=0,g=h.matrixWorldInverse;for(let _=0,v=c.length;_<v;_++){let y=c[_];if(y.isSunLight){let S=i.sun[u];S.direction.setFromMatrixPosition(y.matrixWorld),S.direction.transformDirection(g),u++}else if(y.isDirectionalLight){let S=i.directional[f];S.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(g),f++}else if(y.isSpotLight){let S=i.spot[p];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(g),S.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(g),p++}else if(y.isRectAreaLight){let S=i.rectArea[x];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(g),o.identity(),r.copy(y.matrixWorld),r.premultiply(g),o.extractRotation(r),S.halfWidth.set(y.width*.5,0,0),S.halfHeight.set(0,y.height*.5,0),S.halfWidth.applyMatrix4(o),S.halfHeight.applyMatrix4(o),x++}else if(y.isPointLight){let S=i.point[d];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(g),d++}else if(y.isHemisphereLight){let S=i.hemi[m];S.direction.setFromMatrixPosition(y.matrixWorld),S.direction.transformDirection(g),m++}}}return{setup:a,setupView:l,state:i}}function Ug(n){let e=new T2(n),t=[],i=[],s=[];function r(u){h.camera=u,t.length=0,i.length=0,s.length=0}function o(u){u.isLightProbeGrid?s.push(u):t.push(u)}function a(u){i.push(u)}function l(){e.setup(t),s.sort((u,f)=>u.priority-f.priority||u.id-f.id)}function c(u){e.setupView(t,u)}let h={lightsArray:t,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:o,pushShadow:a}}function A2(n){let e=new WeakMap;function t(s,r=0){let o=e.get(s),a;return o===void 0?(a=new Ug(n),e.set(s,[a])):r>=o.length?(a=new Ug(n),o.push(a)):a=o[r],a}function i(){e=new WeakMap}return{get:t,dispose:i}}var R2=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,C2=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,P2=[new D(1,0,0),new D(-1,0,0),new D(0,1,0),new D(0,-1,0),new D(0,0,1),new D(0,0,-1)],I2=[new D(0,-1,0),new D(0,-1,0),new D(0,0,1),new D(0,0,-1),new D(0,-1,0),new D(0,-1,0)],Og=new _t,ec=new D,hp=new D;function L2(n,e,t){let i=new br,s=new ae,r=new ae,o=new an,a=new Bh,l=new kh,c={},h=t.maxTextureSize,u={[Rr]:Pn,[Pn]:Rr,[Vn]:Vn},f=new dn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new ae},radius:{value:4}},vertexShader:R2,fragmentShader:C2}),d=f.clone();d.defines.HORIZONTAL_PASS=1;let p=new Mt;p.setAttribute("position",new Vt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new Dt(p,f),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=po;let g=this.type;this.render=function(M,b,w){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||M.length===0)return;this.type===Pm&&(lt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=po);let E=n.getRenderTarget(),C=n.getActiveCubeFace(),L=n.getActiveMipmapLevel(),T=n.state;T.setBlending($s),T.buffers.depth.getReversed()===!0?T.buffers.color.setClear(0,0,0,0):T.buffers.color.setClear(1,1,1,1),T.buffers.depth.setTest(!0),T.setScissorTest(!1);let R=g!==this.type;R&&b.traverse(function(P){P.material&&(Array.isArray(P.material)?P.material.forEach(F=>F.needsUpdate=!0):P.material.needsUpdate=!0)});for(let P=0,F=M.length;P<F;P++){let H=M[P],B=H.shadow;if(B===void 0){lt("WebGLShadowMap:",H,"has no shadow.");continue}if(B.autoUpdate===!1&&B.needsUpdate===!1)continue;s.copy(B.mapSize);let Q=B.getFrameExtents();s.multiply(Q),r.copy(B.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/Q.x),s.x=r.x*Q.x,B.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/Q.y),s.y=r.y*Q.y,B.mapSize.y=r.y));let Z=n.state.buffers.depth.getReversed();if(B.camera._reversedDepth=Z,B.map===null||R===!0){if(B.map!==null&&(B.map.depthTexture!==null&&(B.map.depthTexture.dispose(),B.map.depthTexture=null),B.map.dispose()),this.type===ba){if(H.isPointLight){lt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}B.map=new hn(s.x,s.y,{format:Ir,type:wn,minFilter:gi,magFilter:gi,generateMipmaps:!1}),B.map.texture.name=H.name+".shadowMap",B.map.depthTexture=new Xs(s.x,s.y,Yi),B.map.depthTexture.name=H.name+".shadowMapDepth",B.map.depthTexture.format=Vs,B.map.depthTexture.compareFunction=null,B.map.depthTexture.minFilter=Mn,B.map.depthTexture.magFilter=Mn}else H.isPointLight?(B.map=new nc(s.x),B.map.depthTexture=new Sl(s.x,us)):(B.map=new hn(s.x,s.y),B.map.depthTexture=new Xs(s.x,s.y,us)),B.map.depthTexture.name=H.name+".shadowMap",B.map.depthTexture.format=Vs,this.type===po?(B.map.depthTexture.compareFunction=Z?qd:Xd,B.map.depthTexture.minFilter=gi,B.map.depthTexture.magFilter=gi):(B.map.depthTexture.compareFunction=null,B.map.depthTexture.minFilter=Mn,B.map.depthTexture.magFilter=Mn);B.camera.updateProjectionMatrix()}B.map.isWebGLCubeRenderTarget!==!0&&(B.map.width!==s.x||B.map.height!==s.y)&&B.map.setSize(s.x,s.y);let ee=B.map.isWebGLCubeRenderTarget?6:B.getViewportCount();H.isPointLight!==!0&&B.updateMatrices(H,w);let re=(B.camera.layers.mask&4294967294)!==0?B.camera.layers:w.layers;for(let ve=0;ve<ee;ve++){let Ne=B.getCamera(ve);if(H.isPointLight){let K=B.camera,_e=B.matrix,He=H.distance||K.far;He!==K.far&&(K.far=He,K.updateProjectionMatrix()),ec.setFromMatrixPosition(H.matrixWorld),K.position.copy(ec),hp.copy(K.position),hp.add(P2[ve]),K.up.copy(I2[ve]),K.lookAt(hp),K.updateMatrixWorld(),_e.makeTranslation(-ec.x,-ec.y,-ec.z),Og.multiplyMatrices(K.projectionMatrix,K.matrixWorldInverse),B._frustum.setFromProjectionMatrix(Og,K.coordinateSystem,K.reversedDepth)}if(B.map.isWebGLCubeRenderTarget)n.setRenderTarget(B.map,ve),n.clear();else{ve===0&&(n.setRenderTarget(B.map),n.clear());let K=B.getViewport(ve);o.set(r.x*K.x,r.y*K.y,r.x*K.z,r.y*K.w),T.viewport(o)}i=B.getFrustum(ve),y(b,w,Ne,H,re,this.type)}B.isPointLightShadow!==!0&&this.type===ba&&_(B,w),B.needsUpdate=!1}g=this.type,m.needsUpdate=!1,n.setRenderTarget(E,C,L)};function _(M,b){let w=e.update(x);f.defines.VSM_SAMPLES!==M.blurSamples&&(f.defines.VSM_SAMPLES=M.blurSamples,d.defines.VSM_SAMPLES=M.blurSamples,f.needsUpdate=!0,d.needsUpdate=!0),M.mapPass===null?M.mapPass=new hn(s.x,s.y,{format:Ir,type:wn}):(M.mapPass.width!==M.map.width||M.mapPass.height!==M.map.height)&&M.mapPass.setSize(M.map.width,M.map.height),f.uniforms.shadow_pass.value=M.map.depthTexture,f.uniforms.resolution.value.set(M.map.width,M.map.height),f.uniforms.radius.value=M.radius,n.setRenderTarget(M.mapPass),n.clear(),n.renderBufferDirect(b,null,w,f,x,null),d.uniforms.shadow_pass.value=M.mapPass.texture,d.uniforms.resolution.value.set(M.map.width,M.map.height),d.uniforms.radius.value=M.radius,n.setRenderTarget(M.map),n.clear(),n.renderBufferDirect(b,null,w,d,x,null)}function v(M,b,w,E){let C=null,L=w.isPointLight===!0?M.customDistanceMaterial:M.customDepthMaterial;if(L!==void 0)C=L;else if(C=w.isPointLight===!0?l:a,n.localClippingEnabled&&b.clipShadows===!0&&Array.isArray(b.clippingPlanes)&&b.clippingPlanes.length!==0||b.displacementMap&&b.displacementScale!==0||b.alphaMap&&b.alphaTest>0||b.map&&b.alphaTest>0||b.alphaToCoverage===!0){let T=C.uuid,R=b.uuid,P=c[T];P===void 0&&(P={},c[T]=P);let F=P[R];F===void 0&&(F=C.clone(),P[R]=F,b.addEventListener("dispose",S)),C=F}if(C.visible=b.visible,C.wireframe=b.wireframe,E===ba?C.side=b.shadowSide!==null?b.shadowSide:b.side:C.side=b.shadowSide!==null?b.shadowSide:u[b.side],C.alphaMap=b.alphaMap,C.alphaTest=b.alphaToCoverage===!0?.5:b.alphaTest,C.map=b.map,C.clipShadows=b.clipShadows,C.clippingPlanes=b.clippingPlanes,C.clipIntersection=b.clipIntersection,C.displacementMap=b.displacementMap,C.displacementScale=b.displacementScale,C.displacementBias=b.displacementBias,C.wireframeLinewidth=b.wireframeLinewidth,C.linewidth=b.linewidth,w.isPointLight===!0&&C.isMeshDistanceMaterial===!0){let T=n.properties.get(C);T.light=w}return C}function y(M,b,w,E,C,L){if(M.visible===!1)return;if(M.layers.test(C)&&(M.isMesh||M.isLine||M.isPoints)&&(M.castShadow||M.receiveShadow&&L===ba)&&(!M.frustumCulled||M.intersectsFrustum(i))){M.modelViewMatrix.multiplyMatrices(w.matrixWorldInverse,M.matrixWorld);let P=e.update(M),F=M.material;if(Array.isArray(F)){let H=P.groups;for(let B=0,Q=H.length;B<Q;B++){let Z=H[B],ee=F[Z.materialIndex];if(ee&&ee.visible){let re=v(M,ee,E,L);M.onBeforeShadow(n,M,b,w,P,re,Z),n.renderBufferDirect(w,null,P,re,M,Z),M.onAfterShadow(n,M,b,w,P,re,Z)}}}else if(F.visible){let H=v(M,F,E,L);M.onBeforeShadow(n,M,b,w,P,H,null),n.renderBufferDirect(w,null,P,H,M,null),M.onAfterShadow(n,M,b,w,P,H,null)}}let R=M.children;for(let P=0,F=R.length;P<F;P++)y(R[P],b,w,E,C,L)}function S(M){M.target.removeEventListener("dispose",S);for(let w in c){let E=c[w],C=M.target.uuid;C in E&&(E[C].dispose(),delete E[C])}}}function D2(n,e){function t(){let k=!1,ce=new an,ne=null,Ae=new an(0,0,0,0);return{setMask:function(be){ne!==be&&!k&&(n.colorMask(be,be,be,be),ne=be)},setLocked:function(be){k=be},setClear:function(be,Se,tt,St,xe){xe===!0&&(be*=St,Se*=St,tt*=St),ce.set(be,Se,tt,St),Ae.equals(ce)===!1&&(n.clearColor(be,Se,tt,St),Ae.copy(ce))},reset:function(){k=!1,ne=null,Ae.set(-1,0,0,0)}}}function i(){let k=!1,ce=!1,ne=null,Ae=null,be=null;return{setReversed:function(Se){if(ce!==Se){let tt=e.get("EXT_clip_control");Se?tt.clipControlEXT(tt.LOWER_LEFT_EXT,tt.ZERO_TO_ONE_EXT):tt.clipControlEXT(tt.LOWER_LEFT_EXT,tt.NEGATIVE_ONE_TO_ONE_EXT),ce=Se;let St=be;be=null,this.setClear(St)}},getReversed:function(){return ce},setTest:function(Se){Se?de(n.DEPTH_TEST):qe(n.DEPTH_TEST)},setMask:function(Se){ne!==Se&&!k&&(n.depthMask(Se),ne=Se)},setFunc:function(Se){if(ce&&(Se=lg[Se]),Ae!==Se){switch(Se){case _h:n.depthFunc(n.NEVER);break;case bh:n.depthFunc(n.ALWAYS);break;case Mh:n.depthFunc(n.LESS);break;case ia:n.depthFunc(n.LEQUAL);break;case wh:n.depthFunc(n.EQUAL);break;case Sh:n.depthFunc(n.GEQUAL);break;case Eh:n.depthFunc(n.GREATER);break;case Th:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}Ae=Se}},setLocked:function(Se){k=Se},setClear:function(Se){be!==Se&&(be=Se,ce&&(Se=1-Se),n.clearDepth(Se))},reset:function(){k=!1,ne=null,Ae=null,be=null,ce=!1}}}function s(){let k=!1,ce=null,ne=null,Ae=null,be=null,Se=null,tt=null,St=null,xe=null;return{setTest:function(it){k||(it?de(n.STENCIL_TEST):qe(n.STENCIL_TEST))},setMask:function(it){ce!==it&&!k&&(n.stencilMask(it),ce=it)},setFunc:function(it,wt,Ue){(ne!==it||Ae!==wt||be!==Ue)&&(n.stencilFunc(it,wt,Ue),ne=it,Ae=wt,be=Ue)},setOp:function(it,wt,Ue){(Se!==it||tt!==wt||St!==Ue)&&(n.stencilOp(it,wt,Ue),Se=it,tt=wt,St=Ue)},setLocked:function(it){k=it},setClear:function(it){xe!==it&&(n.clearStencil(it),xe=it)},reset:function(){k=!1,ce=null,ne=null,Ae=null,be=null,Se=null,tt=null,St=null,xe=null}}}let r=new t,o=new i,a=new s,l={},c=new WeakMap,h={},u={},f={},d=new WeakMap,p=[],x=null,m=!1,g=null,_=null,v=null,y=null,S=null,M=null,b=null,w=new ye(0,0,0),E=0,C=!1,L=null,T=null,R=null,P=null,F=null,H=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),B=!1,Q=0,Z=n.getParameter(n.VERSION);Z.indexOf("WebGL")!==-1?(Q=parseFloat(/^WebGL (\d)/.exec(Z)[1]),B=Q>=1):Z.indexOf("OpenGL ES")!==-1&&(Q=parseFloat(/^OpenGL ES (\d)/.exec(Z)[1]),B=Q>=2);let ee=null,re={},ve=n.getParameter(n.SCISSOR_BOX),Ne=n.getParameter(n.VIEWPORT),K=new an().fromArray(ve),_e=new an().fromArray(Ne);function He(k,ce,ne,Ae){let be=new Uint8Array(4),Se=n.createTexture();n.bindTexture(k,Se),n.texParameteri(k,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(k,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let tt=0;tt<ne;tt++)k===n.TEXTURE_3D||k===n.TEXTURE_2D_ARRAY?n.texImage3D(ce,0,n.RGBA,1,1,Ae,0,n.RGBA,n.UNSIGNED_BYTE,be):n.texImage2D(ce+tt,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,be);return Se}let Je={};Je[n.TEXTURE_2D]=He(n.TEXTURE_2D,n.TEXTURE_2D,1),Je[n.TEXTURE_CUBE_MAP]=He(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),Je[n.TEXTURE_2D_ARRAY]=He(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),Je[n.TEXTURE_3D]=He(n.TEXTURE_3D,n.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),de(n.DEPTH_TEST),o.setFunc(ia),Ge(!1),De(Dd),de(n.CULL_FACE),Ee($s);function de(k){h[k]!==!0&&(n.enable(k),h[k]=!0)}function qe(k){h[k]!==!1&&(n.disable(k),h[k]=!1)}function Xt(k,ce){return f[k]!==ce?(n.bindFramebuffer(k,ce),f[k]=ce,k===n.DRAW_FRAMEBUFFER&&(f[n.FRAMEBUFFER]=ce),k===n.FRAMEBUFFER&&(f[n.DRAW_FRAMEBUFFER]=ce),!0):!1}function et(k,ce){let ne=p,Ae=!1;if(k){ne=d.get(ce),ne===void 0&&(ne=[],d.set(ce,ne));let be=k.textures;if(ne.length!==be.length||ne[0]!==n.COLOR_ATTACHMENT0){for(let Se=0,tt=be.length;Se<tt;Se++)ne[Se]=n.COLOR_ATTACHMENT0+Se;ne.length=be.length,Ae=!0}}else ne[0]!==n.BACK&&(ne[0]=n.BACK,Ae=!0);Ae&&n.drawBuffers(ne)}function pt(k){return x!==k?(n.useProgram(k),x=k,!0):!1}let bt={[Zs]:n.FUNC_ADD,[Im]:n.FUNC_SUBTRACT,[Lm]:n.FUNC_REVERSE_SUBTRACT};bt[Dm]=n.MIN,bt[Nm]=n.MAX;let ue={[zm]:n.ZERO,[Pr]:n.ONE,[Fm]:n.SRC_COLOR,[Fd]:n.SRC_ALPHA,[Gm]:n.SRC_ALPHA_SATURATE,[km]:n.DST_COLOR,[Om]:n.DST_ALPHA,[Um]:n.ONE_MINUS_SRC_COLOR,[Js]:n.ONE_MINUS_SRC_ALPHA,[Hm]:n.ONE_MINUS_DST_COLOR,[Bm]:n.ONE_MINUS_DST_ALPHA,[Vm]:n.CONSTANT_COLOR,[Wm]:n.ONE_MINUS_CONSTANT_COLOR,[Xm]:n.CONSTANT_ALPHA,[qm]:n.ONE_MINUS_CONSTANT_ALPHA};function Ee(k,ce,ne,Ae,be,Se,tt,St,xe,it){if(k===$s){m===!0&&(qe(n.BLEND),m=!1);return}if(m===!1&&(de(n.BLEND),m=!0),k!==wa){if(k!==g||it!==C){if((_!==Zs||S!==Zs)&&(n.blendEquation(n.FUNC_ADD),_=Zs,S=Zs),it)switch(k){case Ma:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Cr:n.blendFunc(n.ONE,n.ONE);break;case Nd:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case zd:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:ht("WebGLState: Invalid blending: ",k);break}else switch(k){case Ma:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Cr:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case Nd:ht("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case zd:ht("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:ht("WebGLState: Invalid blending: ",k);break}v=null,y=null,M=null,b=null,w.set(0,0,0),E=0,g=k,C=it}return}be=be||ce,Se=Se||ne,tt=tt||Ae,(ce!==_||be!==S)&&(n.blendEquationSeparate(bt[ce],bt[be]),_=ce,S=be),(ne!==v||Ae!==y||Se!==M||tt!==b)&&(n.blendFuncSeparate(ue[ne],ue[Ae],ue[Se],ue[tt]),v=ne,y=Ae,M=Se,b=tt),(St.equals(w)===!1||xe!==E)&&(n.blendColor(St.r,St.g,St.b,xe),w.copy(St),E=xe),g=k,C=!1}function Me(k,ce){k.side===Vn?qe(n.CULL_FACE):de(n.CULL_FACE);let ne=k.side===Pn;ce&&(ne=!ne),Ge(ne),k.blending===Ma&&k.transparent===!1?Ee($s):Ee(k.blending,k.blendEquation,k.blendSrc,k.blendDst,k.blendEquationAlpha,k.blendSrcAlpha,k.blendDstAlpha,k.blendColor,k.blendAlpha,k.premultipliedAlpha),o.setFunc(k.depthFunc),o.setTest(k.depthTest),o.setMask(k.depthWrite),r.setMask(k.colorWrite);let Ae=k.stencilWrite;a.setTest(Ae),Ae&&(a.setMask(k.stencilWriteMask),a.setFunc(k.stencilFunc,k.stencilRef,k.stencilFuncMask),a.setOp(k.stencilFail,k.stencilZFail,k.stencilZPass)),Ke(k.polygonOffset,k.polygonOffsetFactor,k.polygonOffsetUnits),k.alphaToCoverage===!0?de(n.SAMPLE_ALPHA_TO_COVERAGE):qe(n.SAMPLE_ALPHA_TO_COVERAGE)}function Ge(k){L!==k&&(k?n.frontFace(n.CW):n.frontFace(n.CCW),L=k)}function De(k){k!==Rm?(de(n.CULL_FACE),k!==T&&(k===Dd?n.cullFace(n.BACK):k===Cm?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):qe(n.CULL_FACE),T=k}function vt(k){k!==R&&(B&&n.lineWidth(k),R=k)}function Ke(k,ce,ne){k?(de(n.POLYGON_OFFSET_FILL),(P!==ce||F!==ne)&&(P=ce,F=ne,o.getReversed()&&(ce=-ce,ne=-ne),n.polygonOffset(ce,ne))):qe(n.POLYGON_OFFSET_FILL)}function Rt(k){k?de(n.SCISSOR_TEST):qe(n.SCISSOR_TEST)}function Pt(k){k===void 0&&(k=n.TEXTURE0+H-1),ee!==k&&(n.activeTexture(k),ee=k)}function Bt(k,ce,ne){ne===void 0&&(ee===null?ne=n.TEXTURE0+H-1:ne=ee);let Ae=re[ne];Ae===void 0&&(Ae={type:void 0,texture:void 0},re[ne]=Ae),(Ae.type!==k||Ae.texture!==ce)&&(ee!==ne&&(n.activeTexture(ne),ee=ne),n.bindTexture(k,ce||Je[k]),Ae.type=k,Ae.texture=ce)}function V(){let k=re[ee];k!==void 0&&k.type!==void 0&&(n.bindTexture(k.type,null),k.type=void 0,k.texture=void 0)}function vn(){try{n.compressedTexImage2D(...arguments)}catch(k){ht("WebGLState:",k)}}function Tt(){try{n.compressedTexImage3D(...arguments)}catch(k){ht("WebGLState:",k)}}function Kt(){try{n.texSubImage2D(...arguments)}catch(k){ht("WebGLState:",k)}}function Ce(){try{n.texSubImage3D(...arguments)}catch(k){ht("WebGLState:",k)}}function fn(){try{n.compressedTexSubImage2D(...arguments)}catch(k){ht("WebGLState:",k)}}function rt(){try{n.compressedTexSubImage3D(...arguments)}catch(k){ht("WebGLState:",k)}}function ft(){try{n.texStorage2D(...arguments)}catch(k){ht("WebGLState:",k)}}function N(){try{n.texStorage3D(...arguments)}catch(k){ht("WebGLState:",k)}}function A(){try{n.texImage2D(...arguments)}catch(k){ht("WebGLState:",k)}}function Y(){try{n.texImage3D(...arguments)}catch(k){ht("WebGLState:",k)}}function ge(k){return u[k]!==void 0?u[k]:n.getParameter(k)}function he(k,ce){u[k]!==ce&&(n.pixelStorei(k,ce),u[k]=ce)}function we(k){K.equals(k)===!1&&(n.scissor(k.x,k.y,k.z,k.w),K.copy(k))}function Pe(k){_e.equals(k)===!1&&(n.viewport(k.x,k.y,k.z,k.w),_e.copy(k))}function se(k,ce){let ne=c.get(ce);ne===void 0&&(ne=new WeakMap,c.set(ce,ne));let Ae=ne.get(k);Ae===void 0&&(Ae=n.getUniformBlockIndex(ce,k.name),n.uniformBlockBinding(ce,Ae,Ae),ne.set(k,Ae))}function le(k,ce,ne){let be=c.get(ce).get(k);l[be]!==ne&&(n.bindBufferBase(n.UNIFORM_BUFFER,be,ne),l[be]=ne)}function Te(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),o.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),n.pixelStorei(n.PACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,n.BROWSER_DEFAULT_WEBGL),n.pixelStorei(n.PACK_ROW_LENGTH,0),n.pixelStorei(n.PACK_SKIP_PIXELS,0),n.pixelStorei(n.PACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_ROW_LENGTH,0),n.pixelStorei(n.UNPACK_IMAGE_HEIGHT,0),n.pixelStorei(n.UNPACK_SKIP_PIXELS,0),n.pixelStorei(n.UNPACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_SKIP_IMAGES,0),h={},u={},ee=null,re={},f={},l={},d=new WeakMap,p=[],x=null,m=!1,g=null,_=null,v=null,y=null,S=null,M=null,b=null,w=new ye(0,0,0),E=0,C=!1,L=null,T=null,R=null,P=null,F=null,K.set(0,0,n.canvas.width,n.canvas.height),_e.set(0,0,n.canvas.width,n.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:de,disable:qe,bindFramebuffer:Xt,drawBuffers:et,useProgram:pt,setBlending:Ee,setMaterial:Me,setFlipSided:Ge,setCullFace:De,setLineWidth:vt,setPolygonOffset:Ke,setScissorTest:Rt,activeTexture:Pt,bindTexture:Bt,unbindTexture:V,compressedTexImage2D:vn,compressedTexImage3D:Tt,texImage2D:A,texImage3D:Y,pixelStorei:he,getParameter:ge,updateUBOMapping:se,uniformBlockBinding:le,texStorage2D:ft,texStorage3D:N,texSubImage2D:Kt,texSubImage3D:Ce,compressedTexSubImage2D:fn,compressedTexSubImage3D:rt,scissor:we,viewport:Pe,reset:Te}}function N2(n,e,t,i,s,r,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new ae,h=new WeakMap,u=new Set,f,d=new WeakMap,p=new Set,x=new FinalizationRegistry(N=>p.delete(N)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(N,A){return m?new OffscreenCanvas(N,A):ra("canvas")}function _(N,A,Y){let ge=1,he=ft(N);if((he.width>Y||he.height>Y)&&(ge=Y/Math.max(he.width,he.height)),ge<1)if(typeof HTMLImageElement<"u"&&N instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&N instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&N instanceof ImageBitmap||typeof VideoFrame<"u"&&N instanceof VideoFrame){let we=Math.floor(ge*he.width),Pe=Math.floor(ge*he.height);f===void 0&&(f=g(we,Pe));let se=A?g(we,Pe):f;return se.width=we,se.height=Pe,se.getContext("2d").drawImage(N,0,0,we,Pe),lt("WebGLRenderer: Texture has been resized from ("+he.width+"x"+he.height+") to ("+we+"x"+Pe+")."),se}else return"data"in N&&lt("WebGLRenderer: Image in DataTexture is too big ("+he.width+"x"+he.height+")."),N;return N}function v(N){return N.generateMipmaps}function y(N){n.generateMipmap(N)}function S(N){return N.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:N.isWebGL3DRenderTarget?n.TEXTURE_3D:N.isWebGLArrayRenderTarget||N.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function M(N,A,Y,ge,he,we=!1){if(N!==null){if(n[N]!==void 0)return n[N];lt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+N+"'")}let Pe;ge&&(Pe=e.get("EXT_texture_norm16"),Pe||lt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let se=A;if(A===n.RED&&(Y===n.FLOAT&&(se=n.R32F),Y===n.HALF_FLOAT&&(se=n.R16F),Y===n.UNSIGNED_BYTE&&(se=n.R8),Y===n.UNSIGNED_SHORT&&Pe&&(se=Pe.R16_EXT),Y===n.SHORT&&Pe&&(se=Pe.R16_SNORM_EXT)),A===n.RED_INTEGER&&(Y===n.UNSIGNED_BYTE&&(se=n.R8UI),Y===n.UNSIGNED_SHORT&&(se=n.R16UI),Y===n.UNSIGNED_INT&&(se=n.R32UI),Y===n.BYTE&&(se=n.R8I),Y===n.SHORT&&(se=n.R16I),Y===n.INT&&(se=n.R32I)),A===n.RG&&(Y===n.FLOAT&&(se=n.RG32F),Y===n.HALF_FLOAT&&(se=n.RG16F),Y===n.UNSIGNED_BYTE&&(se=n.RG8),Y===n.UNSIGNED_SHORT&&Pe&&(se=Pe.RG16_EXT),Y===n.SHORT&&Pe&&(se=Pe.RG16_SNORM_EXT)),A===n.RG_INTEGER&&(Y===n.UNSIGNED_BYTE&&(se=n.RG8UI),Y===n.UNSIGNED_SHORT&&(se=n.RG16UI),Y===n.UNSIGNED_INT&&(se=n.RG32UI),Y===n.BYTE&&(se=n.RG8I),Y===n.SHORT&&(se=n.RG16I),Y===n.INT&&(se=n.RG32I)),A===n.RGB_INTEGER&&(Y===n.UNSIGNED_BYTE&&(se=n.RGB8UI),Y===n.UNSIGNED_SHORT&&(se=n.RGB16UI),Y===n.UNSIGNED_INT&&(se=n.RGB32UI),Y===n.BYTE&&(se=n.RGB8I),Y===n.SHORT&&(se=n.RGB16I),Y===n.INT&&(se=n.RGB32I)),A===n.RGBA_INTEGER&&(Y===n.UNSIGNED_BYTE&&(se=n.RGBA8UI),Y===n.UNSIGNED_SHORT&&(se=n.RGBA16UI),Y===n.UNSIGNED_INT&&(se=n.RGBA32UI),Y===n.BYTE&&(se=n.RGBA8I),Y===n.SHORT&&(se=n.RGBA16I),Y===n.INT&&(se=n.RGBA32I)),A===n.RGB&&(Y===n.UNSIGNED_SHORT&&Pe&&(se=Pe.RGB16_EXT),Y===n.SHORT&&Pe&&(se=Pe.RGB16_SNORM_EXT),Y===n.UNSIGNED_INT_5_9_9_9_REV&&(se=n.RGB9_E5),Y===n.UNSIGNED_INT_10F_11F_11F_REV&&(se=n.R11F_G11F_B10F)),A===n.RGBA){let le=we?xl:At.getTransfer(he);Y===n.FLOAT&&(se=n.RGBA32F),Y===n.HALF_FLOAT&&(se=n.RGBA16F),Y===n.UNSIGNED_BYTE&&(se=le===kt?n.SRGB8_ALPHA8:n.RGBA8),Y===n.UNSIGNED_SHORT&&Pe&&(se=Pe.RGBA16_EXT),Y===n.SHORT&&Pe&&(se=Pe.RGBA16_SNORM_EXT),Y===n.UNSIGNED_SHORT_4_4_4_4&&(se=n.RGBA4),Y===n.UNSIGNED_SHORT_5_5_5_1&&(se=n.RGB5_A1)}return(se===n.R16F||se===n.R32F||se===n.RG16F||se===n.RG32F||se===n.RGBA16F||se===n.RGBA32F)&&e.get("EXT_color_buffer_float"),se}function b(N,A){let Y;return N?A===null||A===us||A===xo?Y=n.DEPTH24_STENCIL8:A===Yi?Y=n.DEPTH32F_STENCIL8:A===Ea&&(Y=n.DEPTH24_STENCIL8,lt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):A===null||A===us||A===xo?Y=n.DEPTH_COMPONENT24:A===Yi?Y=n.DEPTH_COMPONENT32F:A===Ea&&(Y=n.DEPTH_COMPONENT16),Y}function w(N,A){return v(N)===!0||N.isFramebufferTexture&&N.minFilter!==Mn&&N.minFilter!==gi?Math.log2(Math.max(A.width,A.height))+1:N.mipmaps.length>0?N.mipmaps.length:N.isCompressedTexture&&Array.isArray(N.image)?A.mipmaps.length:1}function E(N){let A=new WeakRef(N);i.get(N).__ref=A,p.add(A),x.register(N,A,A)}function C(N){let A=i.get(N).__ref;A!==void 0&&(p.delete(A),x.unregister(A))}function L(N){R(N.target)}function T(N){P(N.target)}function R(N){N.removeEventListener("dispose",L),C(N),H(N),N.isVideoTexture&&h.delete(N),N.isHTMLTexture&&u.delete(N)}function P(N){N.removeEventListener("dispose",T),C(N),Q(N)}function F(){for(let N of p){let A=N.deref();A!==void 0&&(A.isRenderTarget===!0?P(A):R(A))}p.clear(),u.clear()}function H(N){let A=i.get(N);if(A.__webglInit===void 0)return;let Y=N.source,ge=d.get(Y);if(ge){let he=ge[A.__cacheKey];he.usedTimes--,he.usedTimes===0&&B(N),Object.keys(ge).length===0&&d.delete(Y)}i.remove(N)}function B(N){let A=i.get(N);n.deleteTexture(A.__webglTexture);let Y=N.source,ge=d.get(Y);delete ge[A.__cacheKey],o.memory.textures--}function Q(N){let A=i.get(N);A.__depthDisposeCallback&&A.__depthDisposeCallback();let Y=N.depthTexture;if(Y&&Y.renderTarget===N&&R(Y),N.isWebGLCubeRenderTarget)for(let he=0;he<6;he++){if(Array.isArray(A.__webglFramebuffer[he]))for(let we=0;we<A.__webglFramebuffer[he].length;we++)n.deleteFramebuffer(A.__webglFramebuffer[he][we]);else n.deleteFramebuffer(A.__webglFramebuffer[he]);A.__webglDepthbuffer&&n.deleteRenderbuffer(A.__webglDepthbuffer[he])}else{if(Array.isArray(A.__webglFramebuffer))for(let he=0;he<A.__webglFramebuffer.length;he++)n.deleteFramebuffer(A.__webglFramebuffer[he]);else n.deleteFramebuffer(A.__webglFramebuffer);if(A.__webglDepthbuffer&&n.deleteRenderbuffer(A.__webglDepthbuffer),A.__webglMultisampledFramebuffer&&n.deleteFramebuffer(A.__webglMultisampledFramebuffer),A.__webglColorRenderbuffer)for(let he=0;he<A.__webglColorRenderbuffer.length;he++)A.__webglColorRenderbuffer[he]&&n.deleteRenderbuffer(A.__webglColorRenderbuffer[he]);A.__webglDepthRenderbuffer&&n.deleteRenderbuffer(A.__webglDepthRenderbuffer)}let ge=N.textures;for(let he=0,we=ge.length;he<we;he++){let Pe=i.get(ge[he]);Pe.__webglTexture&&(n.deleteTexture(Pe.__webglTexture),o.memory.textures--),i.remove(ge[he])}i.remove(N)}let Z=0;function ee(){Z=0}function re(){return Z}function ve(N){Z=N}function Ne(){let N=Z;return N>=s.maxTextures&&lt("WebGLTextures: Trying to use "+(N+1)+" texture units while this GPU supports only "+s.maxTextures),Z+=1,N}function K(N){let A=[];return A.push(N.wrapS),A.push(N.wrapT),A.push(N.wrapR||0),A.push(N.magFilter),A.push(N.minFilter),A.push(N.anisotropy),A.push(N.internalFormat),A.push(N.format),A.push(N.type),A.push(N.generateMipmaps),A.push(N.mipmapsAutoUpdate),A.push(N.premultiplyAlpha),A.push(N.flipY),A.push(N.unpackAlignment),A.push(N.colorSpace),A.join()}function _e(N,A){let Y=i.get(N);if(N.isVideoTexture&&fn(N),N.isRenderTargetTexture===!1&&N.isExternalTexture!==!0&&N.version>0&&Y.__version!==N.version){let ge=N.image;if(ge===null)lt("WebGLRenderer: Texture marked for update but no image data found.");else if(ge.complete===!1)lt("WebGLRenderer: Texture marked for update but image is incomplete");else{Me(Y,N,A);return}}else N.isExternalTexture&&(Y.__webglTexture=N.sourceTexture?N.sourceTexture:null);t.bindTexture(n.TEXTURE_2D,Y.__webglTexture,n.TEXTURE0+A)}function He(N,A){let Y=i.get(N);if(N.isRenderTargetTexture===!1&&N.version>0&&Y.__version!==N.version){Me(Y,N,A);return}else N.isExternalTexture&&(Y.__webglTexture=N.sourceTexture?N.sourceTexture:null);t.bindTexture(n.TEXTURE_2D_ARRAY,Y.__webglTexture,n.TEXTURE0+A)}function Je(N,A){let Y=i.get(N);if(N.isRenderTargetTexture===!1&&N.version>0&&Y.__version!==N.version){Me(Y,N,A);return}t.bindTexture(n.TEXTURE_3D,Y.__webglTexture,n.TEXTURE0+A)}function de(N,A){let Y=i.get(N);if(N.version>0&&Y.__version!==N.version){Ge(Y,N,A);return}t.bindTexture(n.TEXTURE_CUBE_MAP,Y.__webglTexture,n.TEXTURE0+A)}let qe={[Gs]:n.REPEAT,[vs]:n.CLAMP_TO_EDGE,[Ah]:n.MIRRORED_REPEAT},Xt={[Mn]:n.NEAREST,[Zm]:n.NEAREST_MIPMAP_NEAREST,[Yl]:n.NEAREST_MIPMAP_LINEAR,[gi]:n.LINEAR,[tu]:n.LINEAR_MIPMAP_NEAREST,[js]:n.LINEAR_MIPMAP_LINEAR},et={[Km]:n.NEVER,[Yd]:n.ALWAYS,[eg]:n.LESS,[Xd]:n.LEQUAL,[tg]:n.EQUAL,[qd]:n.GEQUAL,[ng]:n.GREATER,[ig]:n.NOTEQUAL};function pt(N,A){if(A.type===Yi&&e.has("OES_texture_float_linear")===!1&&(A.magFilter===gi||A.magFilter===tu||A.magFilter===Yl||A.magFilter===js||A.minFilter===gi||A.minFilter===tu||A.minFilter===Yl||A.minFilter===js)&&lt("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),n.texParameteri(N,n.TEXTURE_WRAP_S,qe[A.wrapS]),n.texParameteri(N,n.TEXTURE_WRAP_T,qe[A.wrapT]),(N===n.TEXTURE_3D||N===n.TEXTURE_2D_ARRAY)&&n.texParameteri(N,n.TEXTURE_WRAP_R,qe[A.wrapR]),n.texParameteri(N,n.TEXTURE_MAG_FILTER,Xt[A.magFilter]),n.texParameteri(N,n.TEXTURE_MIN_FILTER,Xt[A.minFilter]),A.compareFunction&&(n.texParameteri(N,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(N,n.TEXTURE_COMPARE_FUNC,et[A.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(A.magFilter===Mn||A.minFilter!==Yl&&A.minFilter!==js||A.type===Yi&&e.has("OES_texture_float_linear")===!1)return;if(A.anisotropy>1||i.get(A).__currentAnisotropy){let Y=e.get("EXT_texture_filter_anisotropic");n.texParameterf(N,Y.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(A.anisotropy,s.getMaxAnisotropy())),i.get(A).__currentAnisotropy=A.anisotropy}}}function bt(N,A){let Y=!1;N.__webglInit===void 0&&(N.__webglInit=!0,A.addEventListener("dispose",L),E(A));let ge=A.source,he=d.get(ge);he===void 0&&(he={},d.set(ge,he));let we=K(A);if(we!==N.__cacheKey){he[we]===void 0&&(he[we]={texture:n.createTexture(),usedTimes:0},o.memory.textures++,Y=!0),he[we].usedTimes++;let Pe=he[N.__cacheKey];Pe!==void 0&&(he[N.__cacheKey].usedTimes--,Pe.usedTimes===0&&B(A)),N.__cacheKey=we,N.__webglTexture=he[we].texture}return Y}function ue(N,A,Y){return Math.floor(Math.floor(N/Y)/A)}function Ee(N,A,Y,ge){let we=N.updateRanges;if(we.length===0)t.texSubImage2D(n.TEXTURE_2D,0,0,0,A.width,A.height,Y,ge,A.data);else{we.sort((k,ce)=>k.start-ce.start);let Pe=0;for(let k=1;k<we.length;k++){let ce=we[Pe],ne=we[k],Ae=ce.start+ce.count,be=ue(ne.start,A.width,4),Se=ue(ce.start,A.width,4);ne.start<=Ae+1&&be===Se&&ue(ne.start+ne.count-1,A.width,4)===be?ce.count=Math.max(ce.count,ne.start+ne.count-ce.start):(++Pe,we[Pe]=ne)}we.length=Pe+1;let se=t.getParameter(n.UNPACK_ROW_LENGTH),le=t.getParameter(n.UNPACK_SKIP_PIXELS),Te=t.getParameter(n.UNPACK_SKIP_ROWS);t.pixelStorei(n.UNPACK_ROW_LENGTH,A.width);for(let k=0,ce=we.length;k<ce;k++){let ne=we[k],Ae=Math.floor(ne.start/4),be=Math.ceil(ne.count/4),Se=Ae%A.width,tt=Math.floor(Ae/A.width),St=be,xe=1;t.pixelStorei(n.UNPACK_SKIP_PIXELS,Se),t.pixelStorei(n.UNPACK_SKIP_ROWS,tt),t.texSubImage2D(n.TEXTURE_2D,0,Se,tt,St,xe,Y,ge,A.data)}N.clearUpdateRanges(),t.pixelStorei(n.UNPACK_ROW_LENGTH,se),t.pixelStorei(n.UNPACK_SKIP_PIXELS,le),t.pixelStorei(n.UNPACK_SKIP_ROWS,Te)}}function Me(N,A,Y){let ge=n.TEXTURE_2D;(A.isDataArrayTexture||A.isCompressedArrayTexture)&&(ge=n.TEXTURE_2D_ARRAY),A.isData3DTexture&&(ge=n.TEXTURE_3D);let he=bt(N,A),we=A.source;t.bindTexture(ge,N.__webglTexture,n.TEXTURE0+Y);let Pe=i.get(we);if(we.version!==Pe.__version||he===!0){if(t.activeTexture(n.TEXTURE0+Y),(typeof ImageBitmap<"u"&&A.image instanceof ImageBitmap)===!1){let xe=At.getPrimaries(At.workingColorSpace),it=A.colorSpace===Ai?null:At.getPrimaries(A.colorSpace),wt=A.colorSpace===Ai||xe===it?n.NONE:n.BROWSER_DEFAULT_WEBGL;t.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,A.flipY),t.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,A.premultiplyAlpha),t.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,wt)}t.pixelStorei(n.UNPACK_ALIGNMENT,A.unpackAlignment);let le=_(A.image,!1,s.maxTextureSize);le=rt(A,le);let Te=r.convert(A.format,A.colorSpace),k=r.convert(A.type),ce=M(A.internalFormat,Te,k,A.normalized,A.colorSpace,A.isVideoTexture);pt(ge,A);let ne,Ae=A.mipmaps,be=A.isVideoTexture!==!0,Se=Pe.__version===void 0||he===!0,tt=we.dataReady,St=w(A,le);if(A.isDepthTexture)ce=b(A.format===Qs,A.type),Se&&(be?t.texStorage2D(n.TEXTURE_2D,1,ce,le.width,le.height):t.texImage2D(n.TEXTURE_2D,0,ce,le.width,le.height,0,Te,k,null));else if(A.isDataTexture)if(Ae.length>0){be&&Se&&t.texStorage2D(n.TEXTURE_2D,St,ce,Ae[0].width,Ae[0].height);for(let xe=0,it=Ae.length;xe<it;xe++)ne=Ae[xe],be?tt&&t.texSubImage2D(n.TEXTURE_2D,xe,0,0,ne.width,ne.height,Te,k,ne.data):t.texImage2D(n.TEXTURE_2D,xe,ce,ne.width,ne.height,0,Te,k,ne.data);A.generateMipmaps=!1}else be?(Se&&t.texStorage2D(n.TEXTURE_2D,St,ce,le.width,le.height),tt&&Ee(A,le,Te,k)):t.texImage2D(n.TEXTURE_2D,0,ce,le.width,le.height,0,Te,k,le.data);else if(A.isCompressedTexture)if(A.isCompressedArrayTexture){be&&Se&&t.texStorage3D(n.TEXTURE_2D_ARRAY,St,ce,Ae[0].width,Ae[0].height,le.depth);for(let xe=0,it=Ae.length;xe<it;xe++)if(ne=Ae[xe],A.format!==fs)if(Te!==null)if(be){if(tt)if(A.layerUpdates.size>0){let wt=ip(ne.width,ne.height,A.format,A.type);for(let Ue of A.layerUpdates){let $t=ne.data.subarray(Ue*wt/ne.data.BYTES_PER_ELEMENT,(Ue+1)*wt/ne.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,xe,0,0,Ue,ne.width,ne.height,1,Te,$t)}}else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,xe,0,0,0,ne.width,ne.height,le.depth,Te,ne.data)}else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY,xe,ce,ne.width,ne.height,le.depth,0,ne.data,0,0);else lt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else be?tt&&t.texSubImage3D(n.TEXTURE_2D_ARRAY,xe,0,0,0,ne.width,ne.height,le.depth,Te,k,ne.data):t.texImage3D(n.TEXTURE_2D_ARRAY,xe,ce,ne.width,ne.height,le.depth,0,Te,k,ne.data);A.layerUpdates.size>0&&A.clearLayerUpdates()}else{be&&Se&&t.texStorage2D(n.TEXTURE_2D,St,ce,Ae[0].width,Ae[0].height);for(let xe=0,it=Ae.length;xe<it;xe++)ne=Ae[xe],A.format!==fs?Te!==null?be?tt&&t.compressedTexSubImage2D(n.TEXTURE_2D,xe,0,0,ne.width,ne.height,Te,ne.data):t.compressedTexImage2D(n.TEXTURE_2D,xe,ce,ne.width,ne.height,0,ne.data):lt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):be?tt&&t.texSubImage2D(n.TEXTURE_2D,xe,0,0,ne.width,ne.height,Te,k,ne.data):t.texImage2D(n.TEXTURE_2D,xe,ce,ne.width,ne.height,0,Te,k,ne.data)}else if(A.isDataArrayTexture)if(be){if(Se&&t.texStorage3D(n.TEXTURE_2D_ARRAY,St,ce,le.width,le.height,le.depth),tt)if(A.layerUpdates.size>0){let xe=ip(le.width,le.height,A.format,A.type);for(let it of A.layerUpdates){let wt=le.data.subarray(it*xe/le.data.BYTES_PER_ELEMENT,(it+1)*xe/le.data.BYTES_PER_ELEMENT);t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,it,le.width,le.height,1,Te,k,wt)}A.clearLayerUpdates()}else t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,le.width,le.height,le.depth,Te,k,le.data)}else t.texImage3D(n.TEXTURE_2D_ARRAY,0,ce,le.width,le.height,le.depth,0,Te,k,le.data);else if(A.isData3DTexture)be?(Se&&t.texStorage3D(n.TEXTURE_3D,St,ce,le.width,le.height,le.depth),tt&&t.texSubImage3D(n.TEXTURE_3D,0,0,0,0,le.width,le.height,le.depth,Te,k,le.data)):t.texImage3D(n.TEXTURE_3D,0,ce,le.width,le.height,le.depth,0,Te,k,le.data);else if(A.isFramebufferTexture){if(Se)if(be)t.texStorage2D(n.TEXTURE_2D,St,ce,le.width,le.height);else{let xe=le.width,it=le.height;for(let wt=0;wt<St;wt++)t.texImage2D(n.TEXTURE_2D,wt,ce,xe,it,0,Te,k,null),xe>>=1,it>>=1}}else if(A.isHTMLTexture){if("texElementImage2D"in n){let xe=n.canvas;if(xe.hasAttribute("layoutsubtree")||xe.setAttribute("layoutsubtree","true"),le.parentNode!==xe){xe.appendChild(le),u.add(A),xe.onpaint=it=>{let wt=it.changedElements;for(let Ue of u)wt.includes(Ue.image)&&(Ue.needsUpdate=!0)},xe.requestPaint();return}if(n.texElementImage2D.length===3)n.texElementImage2D(n.TEXTURE_2D,n.RGBA8,le);else{let wt=n.RGBA,Ue=n.RGBA,$t=n.UNSIGNED_BYTE;n.texElementImage2D(n.TEXTURE_2D,0,wt,Ue,$t,le)}n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE)}}else if(Ae.length>0){if(be&&Se){let xe=ft(Ae[0]);t.texStorage2D(n.TEXTURE_2D,St,ce,xe.width,xe.height)}for(let xe=0,it=Ae.length;xe<it;xe++)ne=Ae[xe],be?tt&&t.texSubImage2D(n.TEXTURE_2D,xe,0,0,Te,k,ne):t.texImage2D(n.TEXTURE_2D,xe,ce,Te,k,ne);A.generateMipmaps=!1}else if(be){if(Se){let xe=ft(le);t.texStorage2D(n.TEXTURE_2D,St,ce,xe.width,xe.height)}tt&&t.texSubImage2D(n.TEXTURE_2D,0,0,0,Te,k,le)}else t.texImage2D(n.TEXTURE_2D,0,ce,Te,k,le);v(A)&&A.mipmapsAutoUpdate===!0&&y(ge),Pe.__version=we.version,A.onUpdate&&A.onUpdate(A)}N.__version=A.version}function Ge(N,A,Y){if(A.image.length!==6)return;let ge=bt(N,A),he=A.source;t.bindTexture(n.TEXTURE_CUBE_MAP,N.__webglTexture,n.TEXTURE0+Y);let we=i.get(he);if(he.version!==we.__version||ge===!0){t.activeTexture(n.TEXTURE0+Y);let Pe=At.getPrimaries(At.workingColorSpace),se=A.colorSpace===Ai?null:At.getPrimaries(A.colorSpace),le=A.colorSpace===Ai||Pe===se?n.NONE:n.BROWSER_DEFAULT_WEBGL;t.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,A.flipY),t.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,A.premultiplyAlpha),t.pixelStorei(n.UNPACK_ALIGNMENT,A.unpackAlignment),t.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,le);let Te=A.isCompressedTexture||A.image[0].isCompressedTexture,k=A.image[0]&&A.image[0].isDataTexture,ce=[];for(let Ue=0;Ue<6;Ue++)!Te&&!k?ce[Ue]=_(A.image[Ue],!0,s.maxCubemapSize):ce[Ue]=k?A.image[Ue].image:A.image[Ue],ce[Ue]=rt(A,ce[Ue]);let ne=ce[0],Ae=r.convert(A.format,A.colorSpace),be=r.convert(A.type),Se=M(A.internalFormat,Ae,be,A.normalized,A.colorSpace),tt=A.isVideoTexture!==!0,St=we.__version===void 0||ge===!0,xe=he.dataReady,it=w(A,ne);pt(n.TEXTURE_CUBE_MAP,A);let wt;if(A.isDepthTexture){if(Se=b(A.format===Qs,A.type),St)if(tt)t.texStorage2D(n.TEXTURE_CUBE_MAP,1,Se,ne.width,ne.height);else for(let Ue=0;Ue<6;Ue++)t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,0,Se,ne.width,ne.height,0,Ae,be,null)}else if(Te){tt&&St&&t.texStorage2D(n.TEXTURE_CUBE_MAP,it,Se,ne.width,ne.height);for(let Ue=0;Ue<6;Ue++){wt=ce[Ue].mipmaps;for(let $t=0;$t<wt.length;$t++){let Un=wt[$t];A.format!==fs?Ae!==null?tt?xe&&t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t,0,0,Un.width,Un.height,Ae,Un.data):t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t,Se,Un.width,Un.height,0,Un.data):lt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):tt?xe&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t,0,0,Un.width,Un.height,Ae,be,Un.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t,Se,Un.width,Un.height,0,Ae,be,Un.data)}}}else{if(wt=A.mipmaps,tt&&St){wt.length>0&&it++;let Ue=ft(ce[0]);t.texStorage2D(n.TEXTURE_CUBE_MAP,it,Se,Ue.width,Ue.height)}for(let Ue=0;Ue<6;Ue++)if(k){tt?xe&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,0,0,0,ce[Ue].width,ce[Ue].height,Ae,be,ce[Ue].data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,0,Se,ce[Ue].width,ce[Ue].height,0,Ae,be,ce[Ue].data);for(let $t=0;$t<wt.length;$t++){let dr=wt[$t].image[Ue].image;tt?xe&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t+1,0,0,dr.width,dr.height,Ae,be,dr.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t+1,Se,dr.width,dr.height,0,Ae,be,dr.data)}}else{tt?xe&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,0,0,0,Ae,be,ce[Ue]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,0,Se,Ae,be,ce[Ue]);for(let $t=0;$t<wt.length;$t++){let Un=wt[$t];tt?xe&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t+1,0,0,Ae,be,Un.image[Ue]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Ue,$t+1,Se,Ae,be,Un.image[Ue])}}}v(A)&&A.mipmapsAutoUpdate===!0&&y(n.TEXTURE_CUBE_MAP),we.__version=he.version,A.onUpdate&&A.onUpdate(A)}N.__version=A.version}function De(N,A,Y,ge,he,we){let Pe=r.convert(Y.format,Y.colorSpace),se=r.convert(Y.type),le=M(Y.internalFormat,Pe,se,Y.normalized,Y.colorSpace),Te=i.get(A),k=i.get(Y);if(k.__renderTarget=A,!Te.__hasExternalTextures){let ce=Math.max(1,A.width>>we),ne=Math.max(1,A.height>>we);he===n.TEXTURE_3D||he===n.TEXTURE_2D_ARRAY?t.texImage3D(he,we,le,ce,ne,A.depth,0,Pe,se,null):t.texImage2D(he,we,le,ce,ne,0,Pe,se,null)}t.bindFramebuffer(n.FRAMEBUFFER,N),Ce(A)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,ge,he,k.__webglTexture,0,Kt(A)):(he===n.TEXTURE_2D||he>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&he<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,ge,he,k.__webglTexture,we),t.bindFramebuffer(n.FRAMEBUFFER,null)}function vt(N,A,Y){if(n.bindRenderbuffer(n.RENDERBUFFER,N),A.depthBuffer){let ge=A.depthTexture,he=ge&&ge.isDepthTexture?ge.type:null,we=b(A.stencilBuffer,he),Pe=A.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;Ce(A)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,Kt(A),we,A.width,A.height):Y?n.renderbufferStorageMultisample(n.RENDERBUFFER,Kt(A),we,A.width,A.height):n.renderbufferStorage(n.RENDERBUFFER,we,A.width,A.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,Pe,n.RENDERBUFFER,N)}else{let ge=A.textures;for(let he=0;he<ge.length;he++){let we=ge[he],Pe=r.convert(we.format,we.colorSpace),se=r.convert(we.type),le=M(we.internalFormat,Pe,se,we.normalized,we.colorSpace);Ce(A)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,Kt(A),le,A.width,A.height):Y?n.renderbufferStorageMultisample(n.RENDERBUFFER,Kt(A),le,A.width,A.height):n.renderbufferStorage(n.RENDERBUFFER,le,A.width,A.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function Ke(N,A,Y){let ge=A.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(n.FRAMEBUFFER,N),!(A.depthTexture&&A.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let he=i.get(A.depthTexture);he.__renderTarget=A;let we=ge?A.depthTexture.image[0]:A.depthTexture.image;(!he.__webglTexture||we.width!==A.width||we.height!==A.height)&&(we.width=A.width,we.height=A.height,A.depthTexture.needsUpdate=!0),ge?de(A.depthTexture,0):_e(A.depthTexture,0);let Pe=he.__webglTexture,se=Kt(A),le=ge?n.TEXTURE_CUBE_MAP_POSITIVE_X+Y:n.TEXTURE_2D,Te=A.depthTexture.format===Qs?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;if(A.depthTexture.format===Vs)Ce(A)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,Te,le,Pe,0,se):n.framebufferTexture2D(n.FRAMEBUFFER,Te,le,Pe,0);else if(A.depthTexture.format===Qs)Ce(A)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,Te,le,Pe,0,se):n.framebufferTexture2D(n.FRAMEBUFFER,Te,le,Pe,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Rt(N){let A=i.get(N),Y=N.isWebGLCubeRenderTarget===!0;if(A.__boundDepthTexture!==N.depthTexture){let ge=N.depthTexture;if(A.__depthDisposeCallback&&A.__depthDisposeCallback(),ge){let he=()=>{delete A.__boundDepthTexture,delete A.__depthDisposeCallback,ge.removeEventListener("dispose",he)};ge.addEventListener("dispose",he),A.__depthDisposeCallback=he}A.__boundDepthTexture=ge}if(N.depthTexture&&!A.__autoAllocateDepthBuffer)if(Y)for(let ge=0;ge<6;ge++)Ke(A.__webglFramebuffer[ge],N,ge);else N.texture.mipmaps.length>0?Ke(A.__webglFramebuffer[0],N,0):Ke(A.__webglFramebuffer,N,0);else if(Y){A.__webglDepthbuffer=[];for(let ge=0;ge<6;ge++)if(t.bindFramebuffer(n.FRAMEBUFFER,A.__webglFramebuffer[ge]),A.__webglDepthbuffer[ge]===void 0)A.__webglDepthbuffer[ge]=n.createRenderbuffer(),vt(A.__webglDepthbuffer[ge],N,!1);else{let he=N.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,we=A.__webglDepthbuffer[ge];n.bindRenderbuffer(n.RENDERBUFFER,we),n.framebufferRenderbuffer(n.FRAMEBUFFER,he,n.RENDERBUFFER,we)}}else if(N.texture.mipmaps.length>0?t.bindFramebuffer(n.FRAMEBUFFER,A.__webglFramebuffer[0]):t.bindFramebuffer(n.FRAMEBUFFER,A.__webglFramebuffer),A.__webglDepthbuffer===void 0)A.__webglDepthbuffer=n.createRenderbuffer(),vt(A.__webglDepthbuffer,N,!1);else{let he=N.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,we=A.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,we),n.framebufferRenderbuffer(n.FRAMEBUFFER,he,n.RENDERBUFFER,we)}t.bindFramebuffer(n.FRAMEBUFFER,null)}function Pt(N,A,Y){let ge=i.get(N);A!==void 0&&De(ge.__webglFramebuffer,N,N.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),Y!==void 0&&Rt(N)}function Bt(N){let A=N.texture,Y=i.get(N),ge=i.get(A);N.addEventListener("dispose",T),E(N);let he=N.textures,we=N.isWebGLCubeRenderTarget===!0,Pe=he.length>1;if(Pe||(ge.__webglTexture===void 0&&(ge.__webglTexture=n.createTexture()),ge.__version=A.version,o.memory.textures++),we){Y.__webglFramebuffer=[];for(let se=0;se<6;se++)if(A.mipmaps.length>0){Y.__webglFramebuffer[se]=[];for(let le=0;le<A.mipmaps.length;le++)Y.__webglFramebuffer[se][le]=n.createFramebuffer()}else Y.__webglFramebuffer[se]=n.createFramebuffer()}else{if(A.mipmaps.length>0){Y.__webglFramebuffer=[];for(let se=0;se<A.mipmaps.length;se++)Y.__webglFramebuffer[se]=n.createFramebuffer()}else Y.__webglFramebuffer=n.createFramebuffer();if(Pe)for(let se=0,le=he.length;se<le;se++){let Te=i.get(he[se]);Te.__webglTexture===void 0&&(Te.__webglTexture=n.createTexture(),o.memory.textures++)}if(N.samples>0&&Ce(N)===!1){Y.__webglMultisampledFramebuffer=n.createFramebuffer(),Y.__webglColorRenderbuffer=[],t.bindFramebuffer(n.FRAMEBUFFER,Y.__webglMultisampledFramebuffer);for(let se=0;se<he.length;se++){let le=he[se];Y.__webglColorRenderbuffer[se]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,Y.__webglColorRenderbuffer[se]);let Te=r.convert(le.format,le.colorSpace),k=r.convert(le.type),ce=M(le.internalFormat,Te,k,le.normalized,le.colorSpace,N.isXRRenderTarget===!0),ne=Kt(N);n.renderbufferStorageMultisample(n.RENDERBUFFER,ne,ce,N.width,N.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+se,n.RENDERBUFFER,Y.__webglColorRenderbuffer[se])}n.bindRenderbuffer(n.RENDERBUFFER,null),N.depthBuffer&&(Y.__webglDepthRenderbuffer=n.createRenderbuffer(),vt(Y.__webglDepthRenderbuffer,N,!0)),t.bindFramebuffer(n.FRAMEBUFFER,null)}}if(we){t.bindTexture(n.TEXTURE_CUBE_MAP,ge.__webglTexture),pt(n.TEXTURE_CUBE_MAP,A);for(let se=0;se<6;se++)if(A.mipmaps.length>0)for(let le=0;le<A.mipmaps.length;le++)De(Y.__webglFramebuffer[se][le],N,A,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+se,le);else De(Y.__webglFramebuffer[se],N,A,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+se,0);v(A)?y(n.TEXTURE_CUBE_MAP):A.mipmaps.length>0&&n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MAX_LEVEL,A.mipmaps.length-1),t.unbindTexture()}else if(Pe){for(let se=0,le=he.length;se<le;se++){let Te=he[se],k=i.get(Te),ce=n.TEXTURE_2D;(N.isWebGL3DRenderTarget||N.isWebGLArrayRenderTarget)&&(ce=N.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(ce,k.__webglTexture),pt(ce,Te),De(Y.__webglFramebuffer,N,Te,n.COLOR_ATTACHMENT0+se,ce,0),v(Te)&&y(ce)}t.unbindTexture()}else{let se=n.TEXTURE_2D;if((N.isWebGL3DRenderTarget||N.isWebGLArrayRenderTarget)&&(se=N.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(se,ge.__webglTexture),pt(se,A),A.mipmaps.length>0)for(let le=0;le<A.mipmaps.length;le++)De(Y.__webglFramebuffer[le],N,A,n.COLOR_ATTACHMENT0,se,le);else De(Y.__webglFramebuffer,N,A,n.COLOR_ATTACHMENT0,se,0);v(A)?y(se):A.mipmaps.length>0&&n.texParameteri(se,n.TEXTURE_MAX_LEVEL,A.mipmaps.length-1),t.unbindTexture()}N.depthBuffer&&Rt(N)}function V(N){let A=N.textures;for(let Y=0,ge=A.length;Y<ge;Y++){let he=A[Y];if(v(he)&&he.mipmapsAutoUpdate===!0){let we=S(N),Pe=i.get(he).__webglTexture;t.bindTexture(we,Pe),y(we),t.unbindTexture()}}}let vn=[];function Tt(N){if(N.samples>0){if(Ce(N)===!1){let A=N.textures,Y=N.width,ge=N.height,he=n.COLOR_BUFFER_BIT,we=N.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,Pe=i.get(N),se=A.length>1;if(se)for(let Te=0;Te<A.length;Te++)t.bindFramebuffer(n.FRAMEBUFFER,Pe.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+Te,n.RENDERBUFFER,null),t.bindFramebuffer(n.FRAMEBUFFER,Pe.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+Te,n.TEXTURE_2D,null,0);t.bindFramebuffer(n.READ_FRAMEBUFFER,Pe.__webglMultisampledFramebuffer),N.texture.mipmaps.length>0?t.bindFramebuffer(n.DRAW_FRAMEBUFFER,Pe.__webglFramebuffer[0]):t.bindFramebuffer(n.DRAW_FRAMEBUFFER,Pe.__webglFramebuffer);for(let Te=0;Te<A.length;Te++){if(N.resolveDepthBuffer&&(N.depthBuffer&&(he|=n.DEPTH_BUFFER_BIT),N.stencilBuffer&&N.resolveStencilBuffer&&(he|=n.STENCIL_BUFFER_BIT)),se){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,Pe.__webglColorRenderbuffer[Te]);let k=i.get(A[Te]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,k,0)}n.blitFramebuffer(0,0,Y,ge,0,0,Y,ge,he,n.NEAREST),l===!0&&(vn.length=0,vn.push(n.COLOR_ATTACHMENT0+Te),N.depthBuffer&&N.storeMultisampledDepthBuffer===!1&&vn.push(we),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,vn))}if(t.bindFramebuffer(n.READ_FRAMEBUFFER,null),t.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),se)for(let Te=0;Te<A.length;Te++){t.bindFramebuffer(n.FRAMEBUFFER,Pe.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+Te,n.RENDERBUFFER,Pe.__webglColorRenderbuffer[Te]);let k=i.get(A[Te]).__webglTexture;t.bindFramebuffer(n.FRAMEBUFFER,Pe.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+Te,n.TEXTURE_2D,k,0)}t.bindFramebuffer(n.DRAW_FRAMEBUFFER,Pe.__webglMultisampledFramebuffer)}else if(N.depthBuffer&&N.storeMultisampledDepthBuffer===!1&&l){let A=N.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[A])}}}function Kt(N){return Math.min(s.maxSamples,N.samples)}function Ce(N){let A=i.get(N);return N.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&A.__useRenderToTexture!==!1}function fn(N){let A=o.render.frame;h.get(N)!==A&&(h.set(N,A),N.update())}function rt(N,A){let Y=N.colorSpace,ge=N.format,he=N.type;return N.isCompressedTexture===!0||N.isVideoTexture===!0||Y!==gl&&Y!==Ai&&(At.getTransfer(Y)===kt?(ge!==fs||he!==ai)&&lt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):ht("WebGLTextures: Unsupported texture color space:",Y)),A}function ft(N){return typeof HTMLImageElement<"u"&&N instanceof HTMLImageElement?(c.width=N.naturalWidth||N.width,c.height=N.naturalHeight||N.height):typeof VideoFrame<"u"&&N instanceof VideoFrame?(c.width=N.displayWidth,c.height=N.displayHeight):(c.width=N.width,c.height=N.height),c}this.allocateTextureUnit=Ne,this.resetTextureUnits=ee,this.getTextureUnits=re,this.setTextureUnits=ve,this.setTexture2D=_e,this.setTexture2DArray=He,this.setTexture3D=Je,this.setTextureCube=de,this.rebindTextures=Pt,this.setupRenderTarget=Bt,this.updateRenderTargetMipmap=V,this.updateMultisampleRenderTarget=Tt,this.setupDepthRenderbuffer=Rt,this.setupFrameBufferTexture=De,this.useMultisampledRTT=Ce,this.dispose=F}function z2(n,e){function t(i,s=Ai){let r,o=At.getTransfer(s);if(i===ai)return n.UNSIGNED_BYTE;if(i===iu)return n.UNSIGNED_SHORT_4_4_4_4;if(i===su)return n.UNSIGNED_SHORT_5_5_5_1;if(i===Hd)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===Gd)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===Bd)return n.BYTE;if(i===kd)return n.SHORT;if(i===Ea)return n.UNSIGNED_SHORT;if(i===nu)return n.INT;if(i===us)return n.UNSIGNED_INT;if(i===Yi)return n.FLOAT;if(i===wn)return n.HALF_FLOAT;if(i===Vd)return n.ALPHA;if(i===Wd)return n.RGB;if(i===fs)return n.RGBA;if(i===Vs)return n.DEPTH_COMPONENT;if(i===Qs)return n.DEPTH_STENCIL;if(i===ru)return n.RED;if(i===ou)return n.RED_INTEGER;if(i===Ir)return n.RG;if(i===au)return n.RG_INTEGER;if(i===lu)return n.RGBA_INTEGER;if(i===$l||i===Zl||i===Jl||i===jl)if(o===kt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===$l)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Zl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===Jl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===jl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===$l)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Zl)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===Jl)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===jl)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===cu||i===hu||i===uu||i===fu)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===cu)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===hu)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===uu)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===fu)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===du||i===pu||i===mu||i===gu||i===xu||i===Ql||i===yu)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(i===du||i===pu)return o===kt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===mu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===gu)return r.COMPRESSED_R11_EAC;if(i===xu)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Ql)return r.COMPRESSED_RG11_EAC;if(i===yu)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===vu||i===_u||i===bu||i===Mu||i===wu||i===Su||i===Eu||i===Tu||i===Au||i===Ru||i===Cu||i===Pu||i===Iu||i===Lu)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(i===vu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===_u)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===bu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Mu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===wu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Su)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Eu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Tu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Au)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Ru)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Cu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===Pu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Iu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Lu)return o===kt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Du||i===Nu||i===zu)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(i===Du)return o===kt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Nu)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===zu)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Fu||i===Uu||i===Kl||i===Ou)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(i===Fu)return r.COMPRESSED_RED_RGTC1_EXT;if(i===Uu)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Kl)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===Ou)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===xo?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:t}}var F2=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,U2=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,xp=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let i=new El(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,i=new dn({vertexShader:F2,fragmentShader:U2,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Dt(new oi(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},yp=class extends bs{constructor(e,t){super();let i=this,s=null,r=1,o=null,a="local-floor",l=1,c=null,h=null,u=null,f=null,d=null,p=null,x=typeof XRWebGLBinding<"u",m=new xp,g={},_=t.getContextAttributes(),v=null,y=null,S=[],M=[],b=new ae,w=null,E=null,C=new Jn;C.viewport=new an;let L=new Jn;L.viewport=new an;let T=[C,L],R=new jh,P=null,F=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(K){let _e=S[K];return _e===void 0&&(_e=new ca,S[K]=_e),_e.getTargetRaySpace()},this.getControllerGrip=function(K){let _e=S[K];return _e===void 0&&(_e=new ca,S[K]=_e),_e.getGripSpace()},this.getHand=function(K){let _e=S[K];return _e===void 0&&(_e=new ca,S[K]=_e),_e.getHandSpace()};function H(K){let _e=M.indexOf(K.inputSource);if(_e===-1)return;let He=S[_e];He!==void 0&&(He.update(K.inputSource,K.frame,c||o),He.dispatchEvent({type:K.type,data:K.inputSource}))}function B(){s.removeEventListener("select",H),s.removeEventListener("selectstart",H),s.removeEventListener("selectend",H),s.removeEventListener("squeeze",H),s.removeEventListener("squeezestart",H),s.removeEventListener("squeezeend",H),s.removeEventListener("end",B),s.removeEventListener("inputsourceschange",Q);for(let K=0;K<S.length;K++){let _e=M[K];_e!==null&&(M[K]=null,S[K].disconnect(_e))}P=null,F=null,m.reset();for(let K in g)delete g[K];if(e.setRenderTarget(v),d=null,f=null,u=null,s=null,y=null,Ne.stop(),i.isPresenting=!1,e.setPixelRatio(w),e.setSize(b.width,b.height,!1),E!==null){let K=E.camera;K.fov=E.fov,K.zoom=E.zoom,K.updateProjectionMatrix(),E=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(K){r=K,i.isPresenting===!0&&lt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(K){a=K,i.isPresenting===!0&&lt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(K){c=K},this.getBaseLayer=function(){return f!==null?f:d},this.getBinding=function(){return u===null&&x&&(u=new XRWebGLBinding(s,t)),u},this.getFrame=function(){return p},this.getSession=function(){return s},this.setSession=async function(K){if(s=K,s!==null){if(v=e.getRenderTarget(),s.addEventListener("select",H),s.addEventListener("selectstart",H),s.addEventListener("selectend",H),s.addEventListener("squeeze",H),s.addEventListener("squeezestart",H),s.addEventListener("squeezeend",H),s.addEventListener("end",B),s.addEventListener("inputsourceschange",Q),_.xrCompatible!==!0&&await t.makeXRCompatible(),w=e.getPixelRatio(),e.getSize(b),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let He=null,Je=null,de=null;_.depth&&(de=_.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,He=_.stencil?Qs:Vs,Je=_.stencil?xo:us);let qe={colorFormat:t.RGBA8,depthFormat:de,scaleFactor:r};u=this.getBinding(),f=u.createProjectionLayer(qe),s.updateRenderState({layers:[f]}),e.setPixelRatio(1),e.setSize(f.textureWidth,f.textureHeight,!1),y=new hn(f.textureWidth,f.textureHeight,{format:fs,type:ai,depthTexture:new Xs(f.textureWidth,f.textureHeight,Je,void 0,void 0,void 0,void 0,void 0,void 0,He),stencilBuffer:_.stencil,colorSpace:e.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}else{let He={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:r};d=new XRWebGLLayer(s,t,He),s.updateRenderState({baseLayer:d}),e.setPixelRatio(1),e.setSize(d.framebufferWidth,d.framebufferHeight,!1),y=new hn(d.framebufferWidth,d.framebufferHeight,{format:fs,type:ai,colorSpace:e.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await s.requestReferenceSpace(a),Ne.setContext(s),Ne.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function Q(K){for(let _e=0;_e<K.removed.length;_e++){let He=K.removed[_e],Je=M.indexOf(He);Je>=0&&(M[Je]=null,S[Je].disconnect(He))}for(let _e=0;_e<K.added.length;_e++){let He=K.added[_e],Je=M.indexOf(He);if(Je===-1){for(let qe=0;qe<S.length;qe++)if(qe>=M.length){M.push(He),Je=qe;break}else if(M[qe]===null){M[qe]=He,Je=qe;break}if(Je===-1)break}let de=S[Je];de&&de.connect(He)}}function Z(K,_e){_e===null?K.matrixWorld.copy(K.matrix):K.matrixWorld.multiplyMatrices(_e.matrixWorld,K.matrix),K.matrixWorldInverse.copy(K.matrixWorld).invert()}this.updateCamera=function(K){if(s===null)return;let _e=K.near,He=K.far;m.texture!==null&&(m.depthNear>0&&(_e=m.depthNear),m.depthFar>0&&(He=m.depthFar)),R.near=L.near=C.near=_e,R.far=L.far=C.far=He,(P!==R.near||F!==R.far)&&(s.updateRenderState({depthNear:R.near,depthFar:R.far}),P=R.near,F=R.far),R.layers.mask=K.layers.mask|6,C.layers.mask=R.layers.mask&-5,L.layers.mask=R.layers.mask&-3;let Je=K.parent,de=R.cameras;Z(R,Je);for(let qe=0;qe<de.length;qe++)Z(de[qe],Je);R.projectionMatrix.copy(C.projectionMatrix),R.projectionMatrixInverse.copy(C.projectionMatrixInverse),E===null&&K.isPerspectiveCamera&&(E={camera:K,fov:K.fov,zoom:K.zoom}),ee(K,R,Je)};function ee(K,_e,He){He===null?K.matrix.copy(_e.matrixWorld):(K.matrix.copy(He.matrixWorld),K.matrix.invert(),K.matrix.multiply(_e.matrixWorld)),K.matrix.decompose(K.position,K.quaternion,K.scale),K.updateMatrixWorld(!0),K.projectionMatrix.copy(_e.projectionMatrix),K.projectionMatrixInverse.copy(_e.projectionMatrixInverse),K.isPerspectiveCamera&&(K.fov=io*2*Math.atan(1/K.projectionMatrix.elements[5]),K.zoom=1)}this.getCamera=function(){return R},this.getFoveation=function(){if(!(f===null&&d===null))return l},this.setFoveation=function(K){l=K,f!==null&&(f.fixedFoveation=K),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=K)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(R)},this.getCameraTexture=function(K){return g[K]};let re=null;function ve(K,_e){if(h=_e.getViewerPose(c||o),p=_e,h!==null){let He=h.views;d!==null&&(e.setRenderTargetFramebuffer(y,d.framebuffer),e.setRenderTarget(y));let Je=!1;He.length!==R.cameras.length&&(R.cameras.length=0,Je=!0);for(let et=0;et<He.length;et++){let pt=He[et],bt=null;if(d!==null)bt=d.getViewport(pt);else{let Ee=u.getViewSubImage(f,pt);bt=Ee.viewport,et===0&&(e.setRenderTargetTextures(y,Ee.colorTexture,Ee.depthStencilTexture),e.setRenderTarget(y))}let ue=T[et];ue===void 0&&(ue=new Jn,ue.layers.enable(et),ue.viewport=new an,T[et]=ue),ue.matrix.fromArray(pt.transform.matrix),ue.matrix.decompose(ue.position,ue.quaternion,ue.scale),ue.projectionMatrix.fromArray(pt.projectionMatrix),ue.projectionMatrixInverse.copy(ue.projectionMatrix).invert(),ue.viewport.set(bt.x,bt.y,bt.width,bt.height),et===0&&(R.matrix.copy(ue.matrix),R.matrix.decompose(R.position,R.quaternion,R.scale)),Je===!0&&R.cameras.push(ue)}let de=s.enabledFeatures;if(de&&de.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&x){u=i.getBinding();let et=u.getDepthInformation(He[0]);et&&et.isValid&&et.texture&&m.init(et,s.renderState)}if(de&&de.includes("camera-access")&&x){e.state.unbindTexture(),u=i.getBinding();for(let et=0;et<He.length;et++){let pt=He[et].camera;if(pt){let bt=g[pt];bt||(bt=new El,g[pt]=bt);let ue=u.getCameraImage(pt);bt.sourceTexture=ue}}}}for(let He=0;He<S.length;He++){let Je=M[He],de=S[He];Je!==null&&de!==void 0&&de.update(Je,_e,c||o)}re&&re(K,_e),_e.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:_e}),p=null}let Ne=new Bg;Ne.setAnimationLoop(ve),this.setAnimationLoop=function(K){re=K},this.dispose=function(){}}},O2=new _t,Zg=new ut;Zg.set(-1,0,0,0,1,0,0,0,1);function B2(n,e){function t(m,g){m.matrixAutoUpdate===!0&&m.updateMatrix(),g.value.copy(m.matrix)}function i(m,g){g.color.getRGB(m.fogColor.value,ep(n)),g.isFog?(m.fogNear.value=g.near,m.fogFar.value=g.far):g.isFogExp2&&(m.fogDensity.value=g.density)}function s(m,g,_,v,y){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(m,g):g.isMeshLambertMaterial?(r(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(m,g),u(m,g)):g.isMeshPhongMaterial?(r(m,g),h(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(m,g),f(m,g),g.isMeshPhysicalMaterial&&d(m,g,y)):g.isMeshMatcapMaterial?(r(m,g),p(m,g)):g.isMeshDepthMaterial?r(m,g):g.isMeshDistanceMaterial?(r(m,g),x(m,g)):g.isMeshNormalMaterial?r(m,g):g.isLineBasicMaterial?(o(m,g),g.isLineDashedMaterial&&a(m,g)):g.isPointsMaterial?l(m,g,_,v):g.isSpriteMaterial?c(m,g):g.isShadowMaterial?(m.color.value.copy(g.color),m.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(m,g){m.opacity.value=g.opacity,g.color&&m.diffuse.value.copy(g.color),g.emissive&&m.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(m.map.value=g.map,t(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.bumpMap&&(m.bumpMap.value=g.bumpMap,t(g.bumpMap,m.bumpMapTransform),m.bumpScale.value=g.bumpScale,g.side===Pn&&(m.bumpScale.value*=-1)),g.normalMap&&(m.normalMap.value=g.normalMap,t(g.normalMap,m.normalMapTransform),m.normalScale.value.copy(g.normalScale),g.side===Pn&&m.normalScale.value.negate()),g.displacementMap&&(m.displacementMap.value=g.displacementMap,t(g.displacementMap,m.displacementMapTransform),m.displacementScale.value=g.displacementScale,m.displacementBias.value=g.displacementBias),g.emissiveMap&&(m.emissiveMap.value=g.emissiveMap,t(g.emissiveMap,m.emissiveMapTransform)),g.specularMap&&(m.specularMap.value=g.specularMap,t(g.specularMap,m.specularMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest);let _=e.get(g),v=_.envMap,y=_.envMapRotation;v&&(m.envMap.value=v,m.envMapRotation.value.setFromMatrix4(O2.makeRotationFromEuler(y)).transpose(),v.isCubeTexture&&v.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(Zg),m.reflectivity.value=g.reflectivity,m.ior.value=g.ior,m.refractionRatio.value=g.refractionRatio),g.lightMap&&(m.lightMap.value=g.lightMap,m.lightMapIntensity.value=g.lightMapIntensity,t(g.lightMap,m.lightMapTransform)),g.aoMap&&(m.aoMap.value=g.aoMap,m.aoMapIntensity.value=g.aoMapIntensity,t(g.aoMap,m.aoMapTransform))}function o(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,g.map&&(m.map.value=g.map,t(g.map,m.mapTransform))}function a(m,g){m.dashSize.value=g.dashSize,m.totalSize.value=g.dashSize+g.gapSize,m.scale.value=g.scale}function l(m,g,_,v){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.size.value=g.size*_,m.scale.value=v*.5,g.map&&(m.map.value=g.map,t(g.map,m.uvTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function c(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.rotation.value=g.rotation,g.map&&(m.map.value=g.map,t(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function h(m,g){m.specular.value.copy(g.specular),m.shininess.value=Math.max(g.shininess,1e-4)}function u(m,g){g.gradientMap&&(m.gradientMap.value=g.gradientMap)}function f(m,g){m.metalness.value=g.metalness,g.metalnessMap&&(m.metalnessMap.value=g.metalnessMap,t(g.metalnessMap,m.metalnessMapTransform)),m.roughness.value=g.roughness,g.roughnessMap&&(m.roughnessMap.value=g.roughnessMap,t(g.roughnessMap,m.roughnessMapTransform)),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)}function d(m,g,_){m.ior.value=g.ior,g.diffuseRoughness>0&&(m.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=g.diffuseRoughnessMap,t(g.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),g.sheen>0&&(m.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),m.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(m.sheenColorMap.value=g.sheenColorMap,t(g.sheenColorMap,m.sheenColorMapTransform)),g.sheenRoughnessMap&&(m.sheenRoughnessMap.value=g.sheenRoughnessMap,t(g.sheenRoughnessMap,m.sheenRoughnessMapTransform))),g.clearcoat>0&&(m.clearcoat.value=g.clearcoat,m.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(m.clearcoatMap.value=g.clearcoatMap,t(g.clearcoatMap,m.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,t(g.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(m.clearcoatNormalMap.value=g.clearcoatNormalMap,t(g.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===Pn&&m.clearcoatNormalScale.value.negate())),g.dispersion>0&&(m.dispersion.value=g.dispersion),g.retroreflectivity>0&&(m.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(m.iridescence.value=g.iridescence,m.iridescenceIOR.value=g.iridescenceIOR,m.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(m.iridescenceMap.value=g.iridescenceMap,t(g.iridescenceMap,m.iridescenceMapTransform)),g.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=g.iridescenceThicknessMap,t(g.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),g.transmission>0&&(m.transmission.value=g.transmission,m.transmissionSamplerMap.value=_.texture,m.transmissionSamplerSize.value.set(_.width,_.height),g.transmissionMap&&(m.transmissionMap.value=g.transmissionMap,t(g.transmissionMap,m.transmissionMapTransform)),m.thickness.value=g.thickness,g.thicknessMap&&(m.thicknessMap.value=g.thicknessMap,t(g.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=g.attenuationDistance,m.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(m.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(m.anisotropyMap.value=g.anisotropyMap,t(g.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=g.specularIntensity,m.specularColor.value.copy(g.specularColor),g.specularColorMap&&(m.specularColorMap.value=g.specularColorMap,t(g.specularColorMap,m.specularColorMapTransform)),g.specularIntensityMap&&(m.specularIntensityMap.value=g.specularIntensityMap,t(g.specularIntensityMap,m.specularIntensityMapTransform))}function p(m,g){g.matcap&&(m.matcap.value=g.matcap)}function x(m,g){let _=e.get(g).light;m.referencePosition.value.setFromMatrixPosition(_.matrixWorld),m.nearDistance.value=_.shadow.camera.near,m.farDistance.value=_.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function k2(n,e,t,i){let s={},r={};function o(_,v){let y=v.program;i.uniformBlockBinding(_,y,s[_.id])}function a(_,v){let y=s[_.id];y===void 0&&(p(_),y=l(_),s[_.id]=y,_.addEventListener("dispose",m));let S=v.program;i.updateUBOMapping(_,S);let M=e.render.frame;r[_.id]!==M&&(c(_),r[_.id]=M)}function l(_){let v=n.createBuffer(),y=_.__size,S=_.usage;return n.bindBuffer(n.UNIFORM_BUFFER,v),n.bufferData(n.UNIFORM_BUFFER,y,S),n.bindBuffer(n.UNIFORM_BUFFER,null),v}function c(_){let v=s[_.id],y=_.uniforms,S=_.__cache;n.bindBuffer(n.UNIFORM_BUFFER,v);for(let M=0,b=y.length;M<b;M++){let w=y[M];if(Array.isArray(w))for(let E=0,C=w.length;E<C;E++)h(w[E],M,E,S);else h(w,M,0,S)}n.bindBuffer(n.UNIFORM_BUFFER,null)}function h(_,v,y,S){if(f(_,v,y,S)===!0){let M=_.__offset,b=_.value;if(Array.isArray(b)){let w=0;for(let E=0;E<b.length;E++){let C=b[E],L=x(C,!0);u(C,_.__data,w),w+=L.storage/Float32Array.BYTES_PER_ELEMENT}}else u(b,_.__data,0);n.bufferSubData(n.UNIFORM_BUFFER,M,_.__data)}}function u(_,v,y){typeof _=="number"||typeof _=="boolean"?v[y]=_:_.isMatrix3?(v[y]=_.elements[0],v[y+1]=_.elements[1],v[y+2]=_.elements[2],v[y+3]=0,v[y+4]=_.elements[3],v[y+5]=_.elements[4],v[y+6]=_.elements[5],v[y+7]=0,v[y+8]=_.elements[6],v[y+9]=_.elements[7],v[y+10]=_.elements[8],v[y+11]=0):ArrayBuffer.isView(_)?v.set(_.subarray(0,v.length-y),y):_.toArray(v,y)}function f(_,v,y,S){let M=_.value,b=v+"_"+y;if(Array.isArray(M)){S[b]===void 0&&(S[b]=[]);let w=S[b],E=!1;for(let C=0;C<M.length;C++)d(M[C],w,C)===!0&&(E=!0);return E}return d(M,S,b)}function d(_,v,y){if(v[y]===void 0)return typeof _=="number"||typeof _=="boolean"?v[y]=_:ArrayBuffer.isView(_)?v[y]=_.slice():v[y]=_.clone(),!0;{let S=v[y];if(typeof _=="number"||typeof _=="boolean"){if(S!==_)return v[y]=_,!0}else{if(ArrayBuffer.isView(_))return!0;if(S.equals(_)===!1)return S.copy(_),!0}}return!1}function p(_){let v=_.uniforms,y=0,S=16;for(let b=0,w=v.length;b<w;b++){let E=Array.isArray(v[b])?v[b]:[v[b]];for(let C=0,L=E.length;C<L;C++){let T=E[C],R=Array.isArray(T.value)?T.value:[T.value],P=Array.isArray(v[b])||Array.isArray(T.value),F=y;for(let B=0,Q=R.length;B<Q;B++){let Z=R[B],ee=x(Z,P),re=y%S,ve=re%ee.boundary,Ne=re+ve;y+=ve,Ne!==0&&S-Ne<ee.storage&&(y+=S-Ne),B===0&&(F=y),y+=ee.storage}let H=T.type==="int"?Int32Array:T.type==="uint"?Uint32Array:Float32Array;T.__data=new H((y-F)/Float32Array.BYTES_PER_ELEMENT),T.__offset=F}}let M=y%S;return M>0&&(y+=S-M),_.__size=y,_.__cache={},this}function x(_,v){let y={boundary:0,storage:0};return typeof _=="number"||typeof _=="boolean"?(y.boundary=4,y.storage=4):_.isVector2?(y.boundary=8,y.storage=8):_.isVector3||_.isColor?(y.boundary=16,y.storage=12):_.isVector4?(y.boundary=16,y.storage=16):_.isMatrix3?(y.boundary=16,y.storage=48):_.isMatrix4?(y.boundary=16,y.storage=64):_.isTexture?lt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(_)?(y.boundary=16,y.storage=_.byteLength):lt("WebGLRenderer: Unsupported uniform value type.",_),v===!0&&(y.boundary=16,y.storage=Math.ceil(y.storage/16)*16),y}function m(_){let v=_.target;v.removeEventListener("dispose",m),n.deleteBuffer(s[v.id]),delete s[v.id],delete r[v.id]}function g(){for(let _ in s)n.deleteBuffer(s[_]);s={},r={}}return{bind:o,update:a,dispose:g}}var H2=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Es=null;function G2(){return Es===null&&(Es=new Ml(H2,16,16,Ir,wn),Es.name="DFG_LUT",Es.minFilter=gi,Es.magFilter=gi,Es.wrapS=vs,Es.wrapT=vs,Es.generateMipmaps=!1,Es.needsUpdate=!0),Es}var Gu=class{constructor(e={}){let{canvas:t=rg(),context:i=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:f=!1,outputBufferType:d=ai}=e;this.isWebGLRenderer=!0;let p;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=o;let x=d,m=new Set([lu,au,ou]),g=new Set([ai,us,Ea,xo,iu,su]),_=new Uint32Array(4),v=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[]},S=null,M=null,b=[],w=[],E=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Ss,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let C=this,L=!1,T=null,R=null,P=null,F=null;this._outputColorSpace=xn;let H=0,B=0,Q=null,Z=-1,ee=null,re=new an,ve=new an,Ne=null,K=new ye(0),_e=0,He=t.width,Je=t.height,de=1,qe=null,Xt=null,et=new an(0,0,He,Je),pt=new an(0,0,He,Je),bt=!1,ue=new br,Ee=new Lh,Me=!1,Ge=!1,De=new _t,vt=new D,Ke=new an,Rt={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Pt=!1;function Bt(){return Q===null?de:1}let V=i;function vn(I,G){return t.getContext(I,G)}let Tt,Kt,Ce,fn,rt,ft,N,A,Y,ge,he,we,Pe,se,le,Te,k,ce,ne,Ae,be,Se,tt;try{let I={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"187"}`),t.addEventListener("webglcontextlost",it,!1),t.addEventListener("webglcontextrestored",wt,!1),t.addEventListener("webglcontextcreationerror",Ue,!1),V===null){let G="webgl2";if(V=vn(G,I),V===null)throw vn(G)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}St()}catch(I){throw t.removeEventListener("webglcontextlost",it,!1),t.removeEventListener("webglcontextrestored",wt,!1),t.removeEventListener("webglcontextcreationerror",Ue,!1),ht("WebGLRenderer: "+I.message),I}function St(){Tt=new KM(V),Tt.init(),be=new z2(V,Tt),Kt=new GM(V,Tt,e,be),Ce=new D2(V,Tt),Kt.reversedDepthBuffer&&f&&Ce.buffers.depth.setReversed(!0),R=V.createFramebuffer(),P=V.createFramebuffer(),F=V.createFramebuffer(),fn=new nw(V),rt=new v2,ft=new N2(V,Tt,Ce,rt,Kt,be,fn),N=new QM(C),A=new s_(V),Se=new kM(V,A),Y=new ew(V,A,fn,Se),ge=new sw(V,Y,A,Se,fn),ce=new iw(V,Kt,ft),le=new VM(rt),he=new y2(C,N,Tt,Kt,Se,le),we=new B2(C,rt),Pe=new b2,se=new A2(Tt),k=new BM(C,N,Ce,ge,p,l),Te=new L2(C,ge,Kt),tt=new k2(V,fn,Kt,Ce),ne=new HM(V,Tt,fn),Ae=new tw(V,Tt,fn),fn.programs=he.programs,C.capabilities=Kt,C.extensions=Tt,C.properties=rt,C.renderLists=Pe,C.shadowMap=Te,C.state=Ce,C.info=fn}x!==ai&&(E=new ow(x,t.width,t.height,a,s,r));let xe=new yp(C,V);this.xr=xe,this.getContext=function(){return V},this.getContextAttributes=function(){return V.getContextAttributes()},this.forceContextLoss=function(){let I=Tt.get("WEBGL_lose_context");I&&I.loseContext()},this.forceContextRestore=function(){let I=Tt.get("WEBGL_lose_context");I&&I.restoreContext()},this.getPixelRatio=function(){return de},this.setPixelRatio=function(I){I!==void 0&&(de=I,this.setSize(He,Je,!1))},this.getSize=function(I){return I.set(He,Je)},this.setSize=function(I,G,j=!0){if(xe.isPresenting){lt("WebGLRenderer: Can't change size while VR device is presenting.");return}He=I,Je=G,t.width=Math.floor(I*de),t.height=Math.floor(G*de),j===!0&&(t.style.width=I+"px",t.style.height=G+"px"),E!==null&&E.setSize(t.width,t.height),this.setViewport(0,0,I,G)},this.getDrawingBufferSize=function(I){return I.set(He*de,Je*de).floor()},this.setDrawingBufferSize=function(I,G,j){He=I,Je=G,de=j,t.width=Math.floor(I*j),t.height=Math.floor(G*j),this.setViewport(0,0,I,G)},this.setEffects=function(I){if(x===ai){ht("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(I){for(let G=0;G<I.length;G++)if(I[G].isOutputPass===!0){lt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}E.setEffects(I||[])},this.getCurrentViewport=function(I){return I.copy(re)},this.getViewport=function(I){return I.copy(et)},this.setViewport=function(I,G,j,q){I.isVector4?et.set(I.x,I.y,I.z,I.w):et.set(I,G,j,q),Ce.viewport(re.copy(et).multiplyScalar(Bt()).round())},this.getScissor=function(I){return I.copy(pt)},this.setScissor=function(I,G,j,q){I.isVector4?pt.set(I.x,I.y,I.z,I.w):pt.set(I,G,j,q),Ce.scissor(ve.copy(pt).multiplyScalar(Bt()).round())},this.getScissorTest=function(){return bt},this.setScissorTest=function(I){Ce.setScissorTest(bt=I)},this.setOpaqueSort=function(I){qe=I},this.setTransparentSort=function(I){Xt=I},this.getClearColor=function(I){return I.copy(k.getClearColor())},this.setClearColor=function(){k.setClearColor(...arguments)},this.getClearAlpha=function(){return k.getClearAlpha()},this.setClearAlpha=function(){k.setClearAlpha(...arguments)},this.clear=function(I=!0,G=!0,j=!0){let q=0;if(I){let $=!1;if(Q!==null){let Ie=Q.texture.format;$=m.has(Ie)}if($){let Ie=Q.texture.type,Xe=g.has(Ie),Re=k.getClearColor(),ke=k.getClearAlpha(),je=Re.r,mt=Re.g,It=Re.b;Xe?(_[0]=je,_[1]=mt,_[2]=It,_[3]=ke,V.clearBufferuiv(V.COLOR,0,_)):(v[0]=je,v[1]=mt,v[2]=It,v[3]=ke,V.clearBufferiv(V.COLOR,0,v))}else q|=V.COLOR_BUFFER_BIT}G&&(q|=V.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),j&&(q|=V.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),q!==0&&V.clear(q)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(I){I.setRenderer(this),T=I},this.dispose=function(){t.removeEventListener("webglcontextlost",it,!1),t.removeEventListener("webglcontextrestored",wt,!1),t.removeEventListener("webglcontextcreationerror",Ue,!1),k.dispose(),Pe.dispose(),se.dispose(),ft.dispose(),rt.dispose(),N.dispose(),ge.dispose(),Y.dispose(),Se.dispose(),tt.dispose(),he.dispose(),xe.dispose(),xe.removeEventListener("sessionstart",z0),xe.removeEventListener("sessionend",F0),Zr.stop()};function it(I){I.preventDefault(),Zd("WebGLRenderer: Context Lost."),L=!0}function wt(){Zd("WebGLRenderer: Context Restored."),L=!1;let I=fn.autoReset,G=Te.enabled,j=Te.autoUpdate,q=Te.needsUpdate,$=Te.type;St(),fn.autoReset=I,Te.enabled=G,Te.autoUpdate=j,Te.needsUpdate=q,Te.type=$}function Ue(I){ht("WebGLRenderer: A WebGL context could not be created. Reason: ",I.statusMessage)}function $t(I){let G=I.target;G.removeEventListener("dispose",$t),Un(G)}function Un(I){dr(I),rt.remove(I)}function dr(I){let G=rt.get(I).programs;G!==void 0&&(G.forEach(function(j){he.releaseProgram(j)}),I.isShaderMaterial&&he.releaseShaderCache(I))}this.renderBufferDirect=function(I,G,j,q,$,Ie){G===null&&(G=Rt);let Xe=$.isMesh&&$.matrixWorld.determinantAffine()<0,Re=wy(I,G,j,q,$);Ce.setMaterial(q,Xe);let ke=j.index,je=1;if(q.wireframe===!0){if(ke=Y.getWireframeAttribute(j),ke===void 0)return;je=2}let mt=j.drawRange,It=j.attributes.position,Ye=mt.start*je,Lt=(mt.start+mt.count)*je;Ie!==null&&(Ye=Math.max(Ye,Ie.start*je),Lt=Math.min(Lt,(Ie.start+Ie.count)*je)),ke!==null?(Ye=Math.max(Ye,0),Lt=Math.min(Lt,ke.count)):It!=null&&(Ye=Math.max(Ye,0),Lt=Math.min(Lt,It.count));let _n=Lt-Ye;if(_n<0||_n===1/0)return;Se.setup($,q,Re,j,ke);let sn,en=ne;if(ke!==null&&(sn=A.get(ke),en=Ae,en.setIndex(sn)),$.isMesh)q.wireframe===!0?(Ce.setLineWidth(q.wireframeLinewidth*Bt()),en.setMode(V.LINES)):en.setMode(V.TRIANGLES);else if($.isLine){let ei=q.linewidth;ei===void 0&&(ei=1),Ce.setLineWidth(ei*Bt()),$.isLineSegments?en.setMode(V.LINES):$.isLineLoop?en.setMode(V.LINE_LOOP):en.setMode(V.LINE_STRIP)}else $.isPoints?en.setMode(V.POINTS):$.isSprite&&en.setMode(V.TRIANGLES);if($.isBatchedMesh)if(Tt.get("WEBGL_multi_draw"))en.renderMultiDraw($._multiDrawStarts,$._multiDrawCounts,$._multiDrawCount);else{let ei=$._multiDrawStarts,$e=$._multiDrawCounts,mi=$._multiDrawCount,Gt=ke?A.get(ke).bytesPerElement:1,Jr=rt.get(q).currentProgram.getUniforms();for(let ti=0;ti<mi;ti++)Jr.setValue(V,"_gl_DrawID",ti),en.render(ei[ti]/Gt,$e[ti])}else if($.isInstancedMesh)en.renderInstances(Ye,_n,$.count);else if(j.isInstancedBufferGeometry){let ei=j._maxInstanceCount!==void 0?j._maxInstanceCount:1/0,$e=Math.min(j.instanceCount,ei);en.renderInstances(Ye,_n,$e)}else en.render(Ye,_n)};function N0(I,G,j,q){T!==null&&I.isNodeMaterial&&T.setObject(q,I),Me===!0&&le.setState(I,j,!1),I.transparent===!0&&I.side===Vn&&I.forceSinglePass===!1?(I.side=Pn,I.needsUpdate=!0,il(I,G,q),I.side=Rr,I.needsUpdate=!0,il(I,G,q),I.side=Vn):il(I,G,q)}this.compile=function(I,G,j=null){j===null&&(j=I),T!==null&&T.renderStart(I,G,j),M=se.get(j),M.init(G),w.push(M),j.traverseVisible(function($){$.isLight&&$.layers.test(G.layers)&&(M.pushLight($),$.castShadow&&M.pushShadow($))}),I!==j&&I.traverseVisible(function($){$.isLight&&$.layers.test(G.layers)&&(M.pushLight($),$.castShadow&&M.pushShadow($))}),M.setupLights(),T!==null&&T.updateLights(M.state.lightsArray),Ge=this.localClippingEnabled,Me=le.init(this.clippingPlanes,Ge),Me===!0&&le.setGlobalState(this.clippingPlanes,G),T!==null&&Te.render(M.state.shadowsArray,j,G);let q=new Set;return I.traverse(function($){if(!($.isMesh||$.isPoints||$.isLine||$.isSprite))return;let Ie=$.material;if(Ie)if(Array.isArray(Ie))for(let Xe=0;Xe<Ie.length;Xe++){let Re=Ie[Xe];N0(Re,j,G,$),q.add(Re)}else N0(Ie,j,G,$),q.add(Ie)}),M=w.pop(),T!==null&&T.renderEnd(),q},this.compileAsync=function(I,G,j=null){let q=this.compile(I,G,j);return new Promise($=>{function Ie(){if(q.forEach(function(Xe){let ke=rt.get(Xe).currentProgram;(ke===void 0||ke.isReady())&&q.delete(Xe)}),q.size===0){$(I);return}setTimeout(Ie,10)}Tt.get("KHR_parallel_shader_compile")!==null?Ie():setTimeout(Ie,10)})};let $f=null;function by(I){$f&&$f(I)}function z0(){Zr.stop()}function F0(){Zr.start()}let Zr=new Bg;Zr.setAnimationLoop(by),typeof self<"u"&&Zr.setContext(self),this.setAnimationLoop=function(I){$f=I,xe.setAnimationLoop(I),I===null?Zr.stop():Zr.start()},xe.addEventListener("sessionstart",z0),xe.addEventListener("sessionend",F0),this.render=function(I,G){if(G!==void 0&&G.isCamera!==!0){ht("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(L===!0)return;T!==null&&T.renderStart(I,G);let j=xe.enabled===!0&&xe.isPresenting===!0,q=E!==null&&(Q===null||j)&&E.begin(C,Q);if(I.matrixWorldAutoUpdate===!0&&I.updateMatrixWorld(),G.parent===null&&G.matrixWorldAutoUpdate===!0&&G.updateMatrixWorld(),xe.enabled===!0&&xe.isPresenting===!0&&(E===null||E.isCompositing()===!1)&&(xe.cameraAutoUpdate===!0&&xe.updateCamera(G),G=xe.getCamera()),I.isScene===!0&&I.onBeforeRender(C,I,G,Q),M=se.get(I,w.length),M.init(G),M.state.textureUnits=ft.getTextureUnits(),w.push(M),De.multiplyMatrices(G.projectionMatrix,G.matrixWorldInverse),G.isArrayCamera?Ee.setFromArrayCamera(G):ue.setFromProjectionMatrix(De,Xi,G.reversedDepth),Ge=this.localClippingEnabled,Me=le.init(this.clippingPlanes,Ge),S=Pe.get(I,b.length),S.init(),b.push(S),this.info.render.frame++,xe.enabled===!0&&xe.isPresenting===!0){let Xe=C.xr.getDepthSensingMesh();Xe!==null&&Zf(Xe,G,-1/0,C.sortObjects)}Zf(I,G,0,C.sortObjects),S.finish(),T!==null&&T.updateLights(M.state.lightsArray),C.sortObjects===!0&&S.sort(qe,Xt),Pt=xe.enabled===!1||xe.isPresenting===!1||xe.hasDepthSensing()===!1,Pt&&k.addToRenderList(S,I),this.info.autoReset===!0&&this.info.reset(),Me===!0&&le.beginShadows();let $=M.state.shadowsArray;if(Te.render($,I,G),Me===!0&&le.endShadows(),(q&&E.hasRenderPass())===!1){let Xe=S.opaque,Re=S.transmissive;if(M.setupLights(),G.isArrayCamera){let ke=G.cameras;if(Re.length>0)for(let je=0,mt=ke.length;je<mt;je++){let It=ke[je];O0(Xe,Re,I,It)}Pt&&k.render(I);for(let je=0,mt=ke.length;je<mt;je++){let It=ke[je];U0(S,I,It,It.viewport)}}else Re.length>0&&O0(Xe,Re,I,G),Pt&&k.render(I),U0(S,I,G)}Q!==null&&B===0&&(ft.updateMultisampleRenderTarget(Q),ft.updateRenderTargetMipmap(Q)),q&&E.end(C),I.isScene===!0&&I.onAfterRender(C,I,G),Se.resetDefaultState(),Z=-1,ee=null,w.pop(),w.length>0?(M=w[w.length-1],ft.setTextureUnits(M.state.textureUnits),Me===!0&&le.setGlobalState(C.clippingPlanes,M.state.camera)):M=null,b.pop(),b.length>0?S=b[b.length-1]:S=null,T!==null&&T.renderEnd()};function Zf(I,G,j,q){if(I.visible===!1)return;if(I.layers.test(G.layers)){if(I.isGroup)j=I.renderOrder;else if(I.isLOD)I.autoUpdate===!0&&I.update(G);else if(I.isLight)M.pushLight(I),I.castShadow&&M.pushShadow(I);else if(I.isSprite){let Xe=G.isArrayCamera?Ee:ue;if(!I.frustumCulled||I.intersectsFrustum(Xe)){q&&Ke.setFromMatrixPosition(I.matrixWorld).applyMatrix4(De);let Re=ge.update(I),ke=I.material;ke.visible&&S.push(I,Re,ke,j,Ke.z,null,G)}}else if(I.isMesh||I.isLine||I.isPoints){let Xe=G.isArrayCamera?Ee:ue;if(!I.frustumCulled||I.intersectsFrustum(Xe)){let Re=ge.update(I),ke=I.material;if(q&&(I.boundingSphere!==void 0?(I.boundingSphere===null&&I.computeBoundingSphere(),Ke.copy(I.boundingSphere.center)):(Re.boundingSphere===null&&Re.computeBoundingSphere(),Ke.copy(Re.boundingSphere.center)),Ke.applyMatrix4(I.matrixWorld).applyMatrix4(De)),Array.isArray(ke)){let je=Re.groups;for(let mt=0,It=je.length;mt<It;mt++){let Ye=je[mt],Lt=ke[Ye.materialIndex];Lt&&Lt.visible&&S.push(I,Re,Lt,j,Ke.z,Ye,G)}}else ke.visible&&S.push(I,Re,ke,j,Ke.z,null,G)}}}let Ie=I.children;for(let Xe=0,Re=Ie.length;Xe<Re;Xe++)Zf(Ie[Xe],G,j,q)}function U0(I,G,j,q){let{opaque:$,transmissive:Ie,transparent:Xe}=I;M.setupLightsView(j),Me===!0&&le.setGlobalState(C.clippingPlanes,j),q&&Ce.viewport(re.copy(q)),$.length>0&&Wc($,G,j),Ie.length>0&&Wc(Ie,G,j),Xe.length>0&&Wc(Xe,G,j),Ce.buffers.depth.setTest(!0),Ce.buffers.depth.setMask(!0),Ce.buffers.color.setMask(!0),Ce.setPolygonOffset(!1)}function O0(I,G,j,q){if((j.isScene===!0?j.overrideMaterial:null)!==null)return;if(M.state.transmissionRenderTarget[q.id]===void 0){let Ye=Tt.has("EXT_color_buffer_half_float")||Tt.has("EXT_color_buffer_float");M.state.transmissionRenderTarget[q.id]=new hn(1,1,{generateMipmaps:!0,type:Ye?wn:ai,minFilter:js,samples:Math.max(4,Kt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:At.workingColorSpace})}let Ie=M.state.transmissionRenderTarget[q.id],Xe=q.viewport||re;Ie.setSize(Xe.z*C.transmissionResolutionScale,Xe.w*C.transmissionResolutionScale);let Re=C.getRenderTarget(),ke=C.getActiveCubeFace(),je=C.getActiveMipmapLevel();C.setRenderTarget(Ie),C.getClearColor(K),_e=C.getClearAlpha(),_e<1&&C.setClearColor(16777215,.5),C.clear(),Pt&&k.render(j);let mt=C.toneMapping;C.toneMapping=Ss;let It=q.viewport;if(q.viewport!==void 0&&(q.viewport=void 0),M.setupLightsView(q),Me===!0&&le.setGlobalState(C.clippingPlanes,q),Wc(I,j,q),ft.updateMultisampleRenderTarget(Ie),ft.updateRenderTargetMipmap(Ie),Tt.has("WEBGL_multisampled_render_to_texture")===!1){let Ye=!1;for(let Lt=0,_n=G.length;Lt<_n;Lt++){let sn=G[Lt],{object:en,geometry:ei,material:$e,group:mi}=sn;if($e.side===Vn&&en.layers.test(q.layers)){let Gt=$e.side;$e.side=Pn,$e.needsUpdate=!0,B0(en,j,q,ei,$e,mi),$e.side=Gt,$e.needsUpdate=!0,Ye=!0}}Ye===!0&&(ft.updateMultisampleRenderTarget(Ie),ft.updateRenderTargetMipmap(Ie))}C.setRenderTarget(Re,ke,je),C.setClearColor(K,_e),It!==void 0&&(q.viewport=It),C.toneMapping=mt}function Wc(I,G,j){let q=G.isScene===!0?G.overrideMaterial:null;for(let $=0,Ie=I.length;$<Ie;$++){let Xe=I[$],{object:Re,geometry:ke,group:je}=Xe,mt=Xe.material;mt.allowOverride===!0&&q!==null&&(mt=q),Re.layers.test(j.layers)&&B0(Re,G,j,ke,mt,je)}}function B0(I,G,j,q,$,Ie){T!==null&&$.isNodeMaterial&&T.setObject(I,$),I.onBeforeRender(C,G,j,q,$,Ie),I.modelViewMatrix.multiplyMatrices(j.matrixWorldInverse,I.matrixWorld),I.normalMatrix.getNormalMatrix(I.modelViewMatrix),$.onBeforeRender(C,G,j,q,I,Ie),$.transparent===!0&&$.side===Vn&&$.forceSinglePass===!1?($.side=Pn,$.needsUpdate=!0,C.renderBufferDirect(j,G,q,$,I,Ie),$.side=Rr,$.needsUpdate=!0,C.renderBufferDirect(j,G,q,$,I,Ie),$.side=Vn):C.renderBufferDirect(j,G,q,$,I,Ie),I.onAfterRender(C,G,j,q,$,Ie)}function k0(I){let G=0;for(let j of I)j.texture!==null&&G++;return G}function il(I,G,j){G.isScene!==!0&&(G=Rt);let q=rt.get(I),$=M.state.lights,Ie=M.state.shadowsArray,Xe=$.state.version,Re=he.getParameters(I,$.state,Ie,G,j,M.state.lightProbeGridArray),ke=he.getProgramCacheKey(Re),je=q.programs;q.environment=I.isMeshStandardMaterial||I.isMeshLambertMaterial||I.isMeshPhongMaterial?G.environment:null,q.fog=G.fog;let mt=I.isMeshStandardMaterial||I.isMeshLambertMaterial&&!I.envMap||I.isMeshPhongMaterial&&!I.envMap;q.envMap=N.get(I.envMap||q.environment,mt),q.envMapRotation=q.environment!==null&&I.envMap===null?G.environmentRotation:I.envMapRotation,je===void 0&&(I.addEventListener("dispose",$t),je=new Map,q.programs=je,q.programVariants=new Map);let It=je.get(ke);if(It!==void 0){if(q.currentProgram===It&&q.lightsStateVersion===Xe)return G0(I,Re),It}else Re.uniforms=he.getUniforms(I),T!==null&&I.isNodeMaterial&&T.build(I,j,Re),I.onBeforeCompile(Re,C),It=he.acquireProgram(Re,ke),je.set(ke,It),q.uniforms=Re.uniforms;let Ye=q.uniforms;return(!I.isShaderMaterial&&!I.isRawShaderMaterial||I.clipping===!0)&&(Ye.clippingPlanes=le.uniform),G0(I,Re),q.needsLights=Ey(I),q.lightsStateVersion=Xe,q.needsLights&&(Ye.ambientLightColor.value=$.state.ambient,Ye.lightProbe.value=$.state.probe,Ye.sunLights.value=$.state.sun,Ye.sunLightShadows.value=$.state.sunShadow,Ye.directionalLights.value=$.state.directional,Ye.directionalLightShadows.value=$.state.directionalShadow,Ye.spotLights.value=$.state.spot,Ye.spotLightShadows.value=$.state.spotShadow,Ye.rectAreaLights.value=$.state.rectArea,Ye.ltc_1.value=$.state.rectAreaLTC1,Ye.ltc_2.value=$.state.rectAreaLTC2,Ye.pointLights.value=$.state.point,Ye.pointLightShadows.value=$.state.pointShadow,Ye.hemisphereLights.value=$.state.hemi,Ye.sunShadowMatrix.value=$.state.sunShadowMatrix,Ye.sunShadowCascade.value=$.state.sunShadowCascade,Ye.directionalShadowMatrix.value=$.state.directionalShadowMatrix,Ye.spotLightMatrix.value=$.state.spotLightMatrix,Ye.spotLightMap.value=$.state.spotLightMap,Ye.pointShadowMatrix.value=$.state.pointShadowMatrix),q.numLightProbeGrids=k0(M.state.lightProbeGridArray),q.currentProgram=It,q.uniformsList=null,It}function My(I,G,j,q,$){let Ie=rt.get(I),Xe=Ie.currentProgram.id+","+q+","+$,Re=Ie.programVariants.get(Xe);return Re===void 0?(Re=il(I,G,j),Ie.programVariants.set(Xe,Re)):(Ie.currentProgram=Re,Ie.uniformsList=null,Ie.outputColorSpace=q,Ie.toneMapping=$),Re}function H0(I){if(I.uniformsList===null){let G=I.currentProgram.getUniforms();I.uniformsList=Aa.seqWithValue(G.seq,I.uniforms)}return I.uniformsList}function G0(I,G){let j=rt.get(I);j.outputColorSpace=G.outputColorSpace,j.batching=G.batching,j.batchingColor=G.batchingColor,j.instancing=G.instancing,j.instancingColor=G.instancingColor,j.instancingMorph=G.instancingMorph,j.skinning=G.skinning,j.morphTargets=G.morphTargets,j.morphNormals=G.morphNormals,j.morphColors=G.morphColors,j.morphTargetsCount=G.morphTargetsCount,j.numClippingPlanes=G.numClippingPlanes,j.numIntersection=G.numClipIntersection,j.vertexAlphas=G.vertexAlphas,j.vertexTangents=G.vertexTangents,j.toneMapping=G.toneMapping}function wy(I,G,j,q,$){G.isScene!==!0&&(G=Rt),ft.resetTextureUnits();let Ie=G.fog,Xe=q.isMeshStandardMaterial||q.isMeshLambertMaterial||q.isMeshPhongMaterial?G.environment:null,Re=Q===null?C.outputColorSpace:Q.isXRRenderTarget===!0?Q.texture.colorSpace:At.workingColorSpace,ke=q.isMeshStandardMaterial||q.isMeshLambertMaterial&&!q.envMap||q.isMeshPhongMaterial&&!q.envMap,je=N.get(q.envMap||Xe,ke),mt=q.vertexColors===!0&&!!j.attributes.color&&j.attributes.color.itemSize===4,It=!!j.attributes.tangent&&(!!q.normalMap||q.anisotropy>0),Ye=!!j.morphAttributes.position,Lt=!!j.morphAttributes.normal,_n=!!j.morphAttributes.color,sn=Ss;q.toneMapped&&(Q===null||Q.isXRRenderTarget===!0)&&(sn=C.toneMapping);let en=j.morphAttributes.position||j.morphAttributes.normal||j.morphAttributes.color,ei=en!==void 0?en.length:0,$e=rt.get(q),mi=M.state.lights;if(Me===!0&&(Ge===!0||I!==ee)){let ln=I===ee&&q.id===Z;le.setState(q,I,ln)}let Gt=!1,Jr=!1;q.version===$e.__version?$e.needsLights&&$e.lightsStateVersion!==mi.state.version||$.isBatchedMesh&&$e.batching===!1||!$.isBatchedMesh&&$e.batching===!0||$.isBatchedMesh&&$e.batchingColor===!0&&$._colorsTexture===null||$.isBatchedMesh&&$e.batchingColor===!1&&$._colorsTexture!==null||$.isInstancedMesh&&$e.instancing===!1||!$.isInstancedMesh&&$e.instancing===!0||$.isSkinnedMesh&&$e.skinning===!1||!$.isSkinnedMesh&&$e.skinning===!0||$.isInstancedMesh&&$e.instancingColor===!0&&$.instanceColor===null||$.isInstancedMesh&&$e.instancingColor===!1&&$.instanceColor!==null||$.isInstancedMesh&&$e.instancingMorph===!0&&$.morphTexture===null||$.isInstancedMesh&&$e.instancingMorph===!1&&$.morphTexture!==null||$e.envMap!==je||q.fog===!0&&$e.fog!==Ie||$e.numClippingPlanes!==void 0&&($e.numClippingPlanes!==le.numPlanes||$e.numIntersection!==le.numIntersection)||$e.vertexAlphas!==mt||$e.vertexTangents!==It||$e.morphTargets!==Ye||$e.morphNormals!==Lt||$e.morphColors!==_n||$e.morphTargetsCount!==ei||$e.numLightProbeGrids!==k0(M.state.lightProbeGridArray)?Gt=!0:($e.outputColorSpace!==Re||$e.toneMapping!==sn)&&(Jr=!0):(Gt=!0,$e.__version=q.version);let ti=$e.currentProgram;(Gt===!0||Jr===!0)&&(ti=Jr===!0?My(q,G,$,Re,sn):il(q,G,$),T&&q.isNodeMaterial&&T.onUpdateProgram(q,ti,$e));let Xc=!1,pr=!1,jr=!1,Ut=ti.getUniforms(),Zn=$e.uniforms;if(Ce.useProgram(ti.program)&&(Xc=!0,pr=!0,jr=!0),q.id!==Z&&(Z=q.id,pr=!0),Xc||ee!==I){Ce.buffers.depth.getReversed()&&I.reversedDepth!==!0&&(I._reversedDepth=!0,I.updateProjectionMatrix()),Ut.setValue(V,"projectionMatrix",I.projectionMatrix),Ut.setValue(V,"viewMatrix",I.matrixWorldInverse);let On=Ut.map.cameraPosition;On!==void 0&&On.setValue(V,vt.setFromMatrixPosition(I.matrixWorld)),Kt.logarithmicDepthBuffer&&Ut.setValue(V,"logDepthBufFC",2/(Math.log(I.far+1)/Math.LN2)),(q.isMeshPhongMaterial||q.isMeshToonMaterial||q.isMeshLambertMaterial||q.isMeshBasicMaterial||q.isMeshStandardMaterial||q.isShaderMaterial)&&Ut.setValue(V,"isOrthographic",I.isOrthographicCamera===!0),ee!==I&&(ee=I,pr=!0,jr=!0)}if($e.needsLights&&(mi.state.sunShadowMap.length>0&&Ut.setValue(V,"sunShadowMap",mi.state.sunShadowMap,ft),mi.state.directionalShadowMap.length>0&&Ut.setValue(V,"directionalShadowMap",mi.state.directionalShadowMap,ft),mi.state.spotShadowMap.length>0&&Ut.setValue(V,"spotShadowMap",mi.state.spotShadowMap,ft),mi.state.pointShadowMap.length>0&&Ut.setValue(V,"pointShadowMap",mi.state.pointShadowMap,ft)),$.isSkinnedMesh){Ut.setOptional(V,$,"bindMatrix"),Ut.setOptional(V,$,"bindMatrixInverse");let ln=$.skeleton;ln&&(ln.boneTexture===null&&ln.computeBoneTexture(),Ut.setValue(V,"boneTexture",ln.boneTexture,ft))}$.isBatchedMesh&&(Ut.setOptional(V,$,"batchingTexture"),Ut.setValue(V,"batchingTexture",$._matricesTexture,ft),Ut.setOptional(V,$,"batchingIdTexture"),Ut.setValue(V,"batchingIdTexture",$._indirectTexture,ft),Ut.setOptional(V,$,"batchingColorTexture"),$._colorsTexture!==null&&Ut.setValue(V,"batchingColorTexture",$._colorsTexture,ft));let os=j.morphAttributes;if((os.position!==void 0||os.normal!==void 0||os.color!==void 0)&&ce.update($,j,ti),(pr||$e.receiveShadow!==$.receiveShadow)&&($e.receiveShadow=$.receiveShadow,Ut.setValue(V,"receiveShadow",$.receiveShadow)),(q.isMeshStandardMaterial||q.isMeshLambertMaterial||q.isMeshPhongMaterial)&&q.envMap===null&&G.environment!==null&&(Zn.envMapIntensity.value=G.environmentIntensity),Zn.dfgLUT!==void 0&&(Zn.dfgLUT.value=G2()),pr){if(Ut.setValue(V,"toneMappingExposure",C.toneMappingExposure),$e.needsLights&&Sy(Zn,jr),Ie&&q.fog===!0&&we.refreshFogUniforms(Zn,Ie),we.refreshMaterialUniforms(Zn,q,de,Je,M.state.transmissionRenderTarget[I.id]),$e.needsLights&&$e.numLightProbeGrids>0){let ln=y,On=0;for(let zs of M.state.lightProbeGridArray)zs.texture!==null&&(ln.textures[On]=zs.texture,ln.min[On]=zs.boundingBox.min,ln.max[On]=zs.boundingBox.max,ln.resolution[On]=zs.resolution,On++);for(let zs in ln)ln[zs].length=On;Zn.probesSH.value=ln.textures,Zn.probesMin.value=ln.min,Zn.probesMax.value=ln.max,Zn.probesResolution.value=ln.resolution}Aa.upload(V,H0($e),Zn,ft)}if(q.isShaderMaterial&&q.uniformsNeedUpdate===!0&&(Aa.upload(V,H0($e),Zn,ft),q.uniformsNeedUpdate=!1),q.isSpriteMaterial&&Ut.setValue(V,"center",$.center),Ut.setValue(V,"modelViewMatrix",$.modelViewMatrix),Ut.setValue(V,"normalMatrix",$.normalMatrix),Ut.setValue(V,"modelMatrix",$.matrixWorld),q.uniformsGroups!==void 0){let ln=q.uniformsGroups;for(let On=0,zs=ln.length;On<zs;On++){let W0=ln[On];tt.update(W0,ti),tt.bind(W0,ti)}}return ti}function Sy(I,G){I.ambientLightColor.needsUpdate=G,I.lightProbe.needsUpdate=G,I.sunLights.needsUpdate=G,I.sunLightShadows.needsUpdate=G,I.directionalLights.needsUpdate=G,I.directionalLightShadows.needsUpdate=G,I.pointLights.needsUpdate=G,I.pointLightShadows.needsUpdate=G,I.spotLights.needsUpdate=G,I.spotLightShadows.needsUpdate=G,I.rectAreaLights.needsUpdate=G,I.hemisphereLights.needsUpdate=G}function Ey(I){return I.isMeshLambertMaterial||I.isMeshToonMaterial||I.isMeshPhongMaterial||I.isMeshStandardMaterial||I.isShadowMaterial||I.isShaderMaterial&&I.lights===!0}this.getActiveCubeFace=function(){return H},this.getActiveMipmapLevel=function(){return B},this.getRenderTarget=function(){return Q},this.setRenderTargetTextures=function(I,G,j){let q=rt.get(I);q.__autoAllocateDepthBuffer=I.resolveDepthBuffer===!1,q.__autoAllocateDepthBuffer===!1&&(q.__useRenderToTexture=!1),rt.get(I.texture).__webglTexture=G,rt.get(I.depthTexture).__webglTexture=q.__autoAllocateDepthBuffer?void 0:j,q.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(I,G){let j=rt.get(I);j.__webglFramebuffer=G,j.__useDefaultFramebuffer=G===void 0},this.setRenderTarget=function(I,G=0,j=0){Q=I,H=G,B=j;let q=null,$=!1,Ie=!1;if(I){let Re=rt.get(I);if(Re.__useDefaultFramebuffer!==void 0){Ce.bindFramebuffer(V.FRAMEBUFFER,Re.__webglFramebuffer),re.copy(I.viewport),ve.copy(I.scissor),Ne=I.scissorTest,Ce.viewport(re),Ce.scissor(ve),Ce.setScissorTest(Ne),Z=-1;return}else if(Re.__webglFramebuffer===void 0)ft.setupRenderTarget(I);else if(Re.__hasExternalTextures)ft.rebindTextures(I,rt.get(I.texture).__webglTexture,rt.get(I.depthTexture).__webglTexture);else if(I.depthBuffer){let mt=I.depthTexture;if(Re.__boundDepthTexture!==mt){if(mt!==null&&rt.has(mt)&&(I.width!==mt.image.width||I.height!==mt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");ft.setupDepthRenderbuffer(I)}}let ke=I.texture;(ke.isData3DTexture||ke.isDataArrayTexture||ke.isCompressedArrayTexture)&&(Ie=!0);let je=rt.get(I).__webglFramebuffer;I.isWebGLCubeRenderTarget?(Array.isArray(je[G])?q=je[G][j]:q=je[G],$=!0):I.samples>0&&ft.useMultisampledRTT(I)===!1?q=rt.get(I).__webglMultisampledFramebuffer:Array.isArray(je)?q=je[j]:q=je,re.copy(I.viewport),ve.copy(I.scissor),Ne=I.scissorTest}else re.copy(et).multiplyScalar(de).floor(),ve.copy(pt).multiplyScalar(de).floor(),Ne=bt;if(j!==0&&(q=R),Ce.bindFramebuffer(V.FRAMEBUFFER,q)&&Ce.drawBuffers(I,q),Ce.viewport(re),Ce.scissor(ve),Ce.setScissorTest(Ne),$){let Re=rt.get(I.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_CUBE_MAP_POSITIVE_X+G,Re.__webglTexture,j)}else if(Ie){let Re=G;for(let ke=0;ke<I.textures.length;ke++){let je=rt.get(I.textures[ke]);V.framebufferTextureLayer(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0+ke,je.__webglTexture,j,Re)}}else if(I!==null&&j!==0){let Re=rt.get(I.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,Re.__webglTexture,j)}Z=-1};function V0(I){let G=rt.get(I);return(G.__readFormat!==I.format||G.__readType!==I.type)&&(G.__readFormat=I.format,G.__readType=I.type,G.__formatReadable=Kt.textureFormatReadable(I.format),G.__typeReadable=Kt.textureTypeReadable(I.type)),G}this.readRenderTargetPixels=function(I,G,j,q,$,Ie,Xe,Re=0){if(!(I&&I.isWebGLRenderTarget)){ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let ke=rt.get(I).__webglFramebuffer;if(I.isWebGLCubeRenderTarget&&Xe!==void 0&&(ke=ke[Xe],Array.isArray(ke)&&(ke=ke[0])),ke){Ce.bindFramebuffer(V.FRAMEBUFFER,ke);try{let je=I.textures[Re],mt=je.format,It=je.type;I.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+Re);let Ye=V0(je);if(Ye.__formatReadable===!1){ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(Ye.__typeReadable===!1){ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}G>=0&&G<=I.width-q&&j>=0&&j<=I.height-$&&V.readPixels(G,j,q,$,be.convert(mt),be.convert(It),Ie)}finally{let je=Q!==null?rt.get(Q).__webglFramebuffer:null;Ce.bindFramebuffer(V.FRAMEBUFFER,je)}}},this.readRenderTargetPixelsAsync=async function(I,G,j,q,$,Ie,Xe,Re=0){if(!(I&&I.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let ke=rt.get(I).__webglFramebuffer;if(I.isWebGLCubeRenderTarget&&Xe!==void 0&&(ke=ke[Xe],Array.isArray(ke)&&(ke=ke[0])),ke)if(G>=0&&G<=I.width-q&&j>=0&&j<=I.height-$){Ce.bindFramebuffer(V.FRAMEBUFFER,ke);let je=I.textures[Re],mt=je.format,It=je.type;I.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+Re);let Ye=V0(je);if(Ye.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(Ye.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Lt=V.createBuffer();V.bindBuffer(V.PIXEL_PACK_BUFFER,Lt),V.bufferData(V.PIXEL_PACK_BUFFER,Ie.byteLength,V.STREAM_READ),V.readPixels(G,j,q,$,be.convert(mt),be.convert(It),0),V.bindBuffer(V.PIXEL_PACK_BUFFER,null);let _n=Q!==null?rt.get(Q).__webglFramebuffer:null;Ce.bindFramebuffer(V.FRAMEBUFFER,_n);let sn=V.fenceSync(V.SYNC_GPU_COMMANDS_COMPLETE,0);return V.flush(),await ag(V,sn,4),V.bindBuffer(V.PIXEL_PACK_BUFFER,Lt),V.getBufferSubData(V.PIXEL_PACK_BUFFER,0,Ie),V.bindBuffer(V.PIXEL_PACK_BUFFER,null),V.deleteBuffer(Lt),V.deleteSync(sn),Ie}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(I,G=null,j=0){let q=Math.pow(2,-j),$=Math.floor(I.image.width*q),Ie=Math.floor(I.image.height*q),Xe=G!==null?G.x:0,Re=G!==null?G.y:0;ft.setTexture2D(I,0),V.copyTexSubImage2D(V.TEXTURE_2D,j,0,0,Xe,Re,$,Ie),Ce.unbindTexture()},this.copyTextureToTexture=function(I,G,j=null,q=null,$=0,Ie=0){let Xe,Re,ke,je,mt,It,Ye,Lt,_n,sn=I.isCompressedTexture?I.mipmaps[Ie]:I.image;if(j!==null)Xe=j.max.x-j.min.x,Re=j.max.y-j.min.y,ke=j.isBox3?j.max.z-j.min.z:1,je=j.min.x,mt=j.min.y,It=j.isBox3?j.min.z:0;else{let Ut=Math.pow(2,-$);Xe=Math.floor(sn.width*Ut),Re=Math.floor(sn.height*Ut),I.isDataArrayTexture?ke=sn.depth:I.isData3DTexture?ke=Math.floor(sn.depth*Ut):ke=1,je=0,mt=0,It=0}q!==null?(Ye=q.x,Lt=q.y,_n=q.z):(Ye=0,Lt=0,_n=0);let en=be.convert(G.format),ei=be.convert(G.type),$e;G.isData3DTexture?(ft.setTexture3D(G,0),$e=V.TEXTURE_3D):G.isDataArrayTexture||G.isCompressedArrayTexture?(ft.setTexture2DArray(G,0),$e=V.TEXTURE_2D_ARRAY):(ft.setTexture2D(G,0),$e=V.TEXTURE_2D),Ce.activeTexture(V.TEXTURE0),Ce.pixelStorei(V.UNPACK_FLIP_Y_WEBGL,G.flipY),Ce.pixelStorei(V.UNPACK_PREMULTIPLY_ALPHA_WEBGL,G.premultiplyAlpha),Ce.pixelStorei(V.UNPACK_ALIGNMENT,G.unpackAlignment);let mi=Ce.getParameter(V.UNPACK_ROW_LENGTH),Gt=Ce.getParameter(V.UNPACK_IMAGE_HEIGHT),Jr=Ce.getParameter(V.UNPACK_SKIP_PIXELS),ti=Ce.getParameter(V.UNPACK_SKIP_ROWS),Xc=Ce.getParameter(V.UNPACK_SKIP_IMAGES);Ce.pixelStorei(V.UNPACK_ROW_LENGTH,sn.width),Ce.pixelStorei(V.UNPACK_IMAGE_HEIGHT,sn.height),Ce.pixelStorei(V.UNPACK_SKIP_PIXELS,je),Ce.pixelStorei(V.UNPACK_SKIP_ROWS,mt),Ce.pixelStorei(V.UNPACK_SKIP_IMAGES,It);let pr=I.isDataArrayTexture||I.isData3DTexture,jr=G.isDataArrayTexture||G.isData3DTexture;if(I.isDepthTexture){let Ut=rt.get(I),Zn=rt.get(G),os=rt.get(Ut.__renderTarget),ln=rt.get(Zn.__renderTarget);Ce.bindFramebuffer(V.READ_FRAMEBUFFER,os.__webglFramebuffer),Ce.bindFramebuffer(V.DRAW_FRAMEBUFFER,ln.__webglFramebuffer);for(let On=0;On<ke;On++)pr&&(V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,rt.get(I).__webglTexture,$,It+On),V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,rt.get(G).__webglTexture,Ie,_n+On)),V.blitFramebuffer(je,mt,je+Xe,mt+Re,Ye,Lt,Ye+Xe,Lt+Re,V.DEPTH_BUFFER_BIT,V.NEAREST);Ce.bindFramebuffer(V.READ_FRAMEBUFFER,null),Ce.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else if($!==0||I.isRenderTargetTexture||rt.has(I)){let Ut=rt.get(I),Zn=rt.get(G);Ce.bindFramebuffer(V.READ_FRAMEBUFFER,P),Ce.bindFramebuffer(V.DRAW_FRAMEBUFFER,F);for(let os=0;os<ke;os++)pr?V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,Ut.__webglTexture,$,It+os):V.framebufferTexture2D(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,Ut.__webglTexture,$),jr?V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,Zn.__webglTexture,Ie,_n+os):V.framebufferTexture2D(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,Zn.__webglTexture,Ie),$!==0?V.blitFramebuffer(je,mt,je+Xe,mt+Re,Ye,Lt,Ye+Xe,Lt+Re,V.COLOR_BUFFER_BIT,V.NEAREST):jr?V.copyTexSubImage3D($e,Ie,Ye,Lt,_n+os,je,mt,Xe,Re):V.copyTexSubImage2D($e,Ie,Ye,Lt,je,mt,Xe,Re);Ce.bindFramebuffer(V.READ_FRAMEBUFFER,null),Ce.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else jr?I.isDataTexture||I.isData3DTexture?V.texSubImage3D($e,Ie,Ye,Lt,_n,Xe,Re,ke,en,ei,sn.data):G.isCompressedArrayTexture?V.compressedTexSubImage3D($e,Ie,Ye,Lt,_n,Xe,Re,ke,en,sn.data):V.texSubImage3D($e,Ie,Ye,Lt,_n,Xe,Re,ke,en,ei,sn):I.isDataTexture?V.texSubImage2D(V.TEXTURE_2D,Ie,Ye,Lt,Xe,Re,en,ei,sn.data):I.isCompressedTexture?V.compressedTexSubImage2D(V.TEXTURE_2D,Ie,Ye,Lt,sn.width,sn.height,en,sn.data):V.texSubImage2D(V.TEXTURE_2D,Ie,Ye,Lt,Xe,Re,en,ei,sn);Ce.pixelStorei(V.UNPACK_ROW_LENGTH,mi),Ce.pixelStorei(V.UNPACK_IMAGE_HEIGHT,Gt),Ce.pixelStorei(V.UNPACK_SKIP_PIXELS,Jr),Ce.pixelStorei(V.UNPACK_SKIP_ROWS,ti),Ce.pixelStorei(V.UNPACK_SKIP_IMAGES,Xc),Ie===0&&G.generateMipmaps===!0&&G.mipmapsAutoUpdate===!0&&V.generateMipmap($e),Ce.unbindTexture()},this.initRenderTarget=function(I){rt.get(I).__webglFramebuffer===void 0&&ft.setupRenderTarget(I)},this.initTexture=function(I){I.isCubeTexture?ft.setTextureCube(I,0):I.isData3DTexture?ft.setTexture3D(I,0):I.isDataArrayTexture||I.isCompressedArrayTexture?ft.setTexture2DArray(I,0):ft.setTexture2D(I,0),Ce.unbindTexture()},this.resetState=function(){H=0,B=0,Q=null,Ce.reset(),Se.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Xi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=At._getDrawingBufferColorSpace(e),t.unpackColorSpace=At._getUnpackColorSpace()}};var Pa={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var ki=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},V2=new Ys(-1,1,1,-1,0,1),vp=class extends Mt{constructor(){super(),this.setAttribute("position",new Oe([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new Oe([0,2,0,0,2,0],2))}},W2=new vp,As=class{constructor(e){this._mesh=new Dt(W2,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,V2)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}};var Xu=class extends ki{constructor(e,t="tDiffuse"){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof dn?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=ds.clone(e.uniforms),this.material=new dn({name:e.name!==void 0?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new As(this.material)}render(e,t,i){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=i.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var sc=class extends ki{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,i){let s=e.getContext(),r=e.state;r.buffers.color.setMask(!1),r.buffers.depth.setMask(!1),r.buffers.color.setLocked(!0),r.buffers.depth.setLocked(!0);let o,a;this.inverse?(o=0,a=1):(o=1,a=0),r.buffers.stencil.setTest(!0),r.buffers.stencil.setOp(s.REPLACE,s.REPLACE,s.REPLACE),r.buffers.stencil.setFunc(s.ALWAYS,o,4294967295),r.buffers.stencil.setClear(a),r.buffers.stencil.setLocked(!0),e.setRenderTarget(i),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),r.buffers.color.setLocked(!1),r.buffers.depth.setLocked(!1),r.buffers.color.setMask(!0),r.buffers.depth.setMask(!0),r.buffers.stencil.setLocked(!1),r.buffers.stencil.setFunc(s.EQUAL,1,4294967295),r.buffers.stencil.setOp(s.KEEP,s.KEEP,s.KEEP),r.buffers.stencil.setLocked(!0)}},qu=class extends ki{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}};var Yu=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let i=e.getSize(new ae);this._width=i.width,this._height=i.height,t=new hn(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:wn}),t.texture.name="EffectComposer.rt1"}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new Xu(Pa),this.copyPass.material.blending=$s,this.timer=new kl}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),i=!1;for(let s=0,r=this.passes.length;s<r;s++){let o=this.passes[s];if(o.enabled!==!1){if(o.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(s),o.render(this.renderer,this.writeBuffer,this.readBuffer,e,i),o.needsSwap){if(i){let a=this.renderer.getContext(),l=this.renderer.state.buffers.stencil;l.setFunc(a.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),l.setFunc(a.EQUAL,1,4294967295)}this.swapBuffers()}sc!==void 0&&(o instanceof sc?i=!0:o instanceof qu&&(i=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new ae);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let i=this._width*this._pixelRatio,s=this._height*this._pixelRatio;this.renderTarget1.setSize(i,s),this.renderTarget2.setSize(i,s);for(let r=0;r<this.passes.length;r++)this.passes[r].setSize(i,s)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var $u=class extends ki{constructor(e,t,i=null,s=null,r=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=i,this.clearColor=s,this.clearAlpha=r,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new ye}render(e,t,i){let s=e.autoClear;e.autoClear=!1;let r,o;this.overrideMaterial!==null&&(o=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(r=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:i),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(r),this.overrideMaterial!==null&&(this.scene.overrideMaterial=o),e.autoClear=s}};var Jg={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new ye(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};var Ia=class n extends ki{constructor(e,t=1,i,s){super(),this.strength=t,this.radius=i,this.threshold=s,this.resolution=e!==void 0?new ae(e.x,e.y):new ae(256,256),this.clearColor=new ye(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let r=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);this.renderTargetBright=new hn(r,o,{type:wn,depthBuffer:!1}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let h=0;h<this.nMips;h++){let u=new hn(r,o,{type:wn,depthBuffer:!1});u.texture.name="UnrealBloomPass.h"+h,u.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(u);let f=new hn(r,o,{type:wn,depthBuffer:!1});f.texture.name="UnrealBloomPass.v"+h,f.texture.generateMipmaps=!1,this.renderTargetsVertical.push(f),r=Math.round(r/2),o=Math.round(o/2)}let a=Jg;this.highPassUniforms=ds.clone(a.uniforms),this.highPassUniforms.luminosityThreshold.value=s,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new dn({uniforms:this.highPassUniforms,vertexShader:a.vertexShader,fragmentShader:a.fragmentShader}),this.separableBlurMaterials=[];let l=[6,10,14,18,22];r=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);for(let h=0;h<this.nMips;h++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(l[h])),this.separableBlurMaterials[h].uniforms.invSize.value=new ae(1/r,1/o),r=Math.round(r/2),o=Math.round(o/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new D(1,1,1),new D(1,1,1),new D(1,1,1),new D(1,1,1),new D(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=ds.clone(Pa.uniforms),this.blendMaterial=new dn({uniforms:this.copyUniforms,vertexShader:Pa.vertexShader,fragmentShader:Pa.fragmentShader,premultipliedAlpha:!0,blending:Cr,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new ye,this._oldClearAlpha=1,this._basic=new Zt,this._fsQuad=new As(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let i=Math.round(e/2),s=Math.round(t/2);this.renderTargetBright.setSize(i,s);for(let r=0;r<this.nMips;r++)this.renderTargetsHorizontal[r].setSize(i,s),this.renderTargetsVertical[r].setSize(i,s),this.separableBlurMaterials[r].uniforms.invSize.value=new ae(1/i,1/s),i=Math.round(i/2),s=Math.round(s/2)}render(e,t,i,s,r){e.getClearColor(this._oldClearColor),this._oldClearAlpha=e.getClearAlpha();let o=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),r&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=i.texture,e.setRenderTarget(null),e.clear(),this._fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=i.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this._fsQuad.render(e);let a=this.renderTargetBright;for(let l=0;l<this.nMips;l++)this._fsQuad.material=this.separableBlurMaterials[l],this.separableBlurMaterials[l].uniforms.colorTexture.value=a.texture,this.separableBlurMaterials[l].uniforms.direction.value=n.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[l]),e.clear(),this._fsQuad.render(e),this.separableBlurMaterials[l].uniforms.colorTexture.value=this.renderTargetsHorizontal[l].texture,this.separableBlurMaterials[l].uniforms.direction.value=n.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[l]),e.clear(),this._fsQuad.render(e),a=this.renderTargetsVertical[l];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this._fsQuad.render(e),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,r&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(i),this._fsQuad.render(e)),e.setClearColor(this._oldClearColor,this._oldClearAlpha),e.autoClear=o}_getSeparableBlurMaterial(e){let t=[],i=e/3;for(let o=0;o<e;o++)t.push(.39894*Math.exp(-.5*o*o/(i*i))/i);let s=[],r=[];for(let o=1;o<e;o+=2){let a=t[o],l=o+1<e?t[o+1]:0,c=a+l;s.push((o*a+(o+1)*l)/c),r.push(c)}return new dn({defines:{KERNEL_PAIRS:s.length},uniforms:{colorTexture:{value:null},invSize:{value:new ae(.5,.5)},direction:{value:new ae(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:s},gaussianWeights:{value:r}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new dn({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};Ia.BlurDirectionX=new ae(1,0);Ia.BlurDirectionY=new ae(0,1);var rc={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var Zu=class extends ki{constructor(){super(),this.isOutputPass=!0,this.uniforms=ds.clone(rc.uniforms),this.material=new wr({name:rc.name,uniforms:this.uniforms,vertexShader:rc.vertexShader,fragmentShader:rc.fragmentShader}),this._fsQuad=new As(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,i){this.uniforms.tDiffuse.value=i.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},At.getTransfer(this._outputColorSpace)===kt&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===Hl?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Gl?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Vl?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===mo?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Xl?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===ql?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===Wl&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var La=class extends Error{constructor(){super("cancelled"),this.name="Cancel"}},yt=(n,e=0,t=1)=>n<e?e:n>t?t:n,un=(n,e,t)=>n+(e-n)*t,ps=(n,e,t,i)=>n+(e-n)*(1-Math.exp(-t*i)),te=(n=1,e)=>e===void 0?Math.random()*n:n+Math.random()*(e-n),bp=(n,e)=>Math.floor(te(n,e+1)),nn=n=>n[Math.random()*n.length|0],Lr=n=>{let e=n.slice();for(let t=e.length-1;t>0;t--){let i=Math.random()*(t+1)|0;[e[t],e[i]]=[e[i],e[t]]}return e},We=Math.PI*2,st={lin:n=>n,in2:n=>n*n,out2:n=>1-(1-n)*(1-n),io2:n=>n<.5?2*n*n:1-Math.pow(-2*n+2,2)/2,in3:n=>n*n*n,out3:n=>1-Math.pow(1-n,3),io3:n=>n<.5?4*n*n*n:1-Math.pow(-2*n+2,3)/2,out5:n=>1-Math.pow(1-n,5),outBack:n=>1+(1.70158+1)*Math.pow(n-1,3)+1.70158*Math.pow(n-1,2),inBack:n=>(1.70158+1)*n*n*n-1.70158*n*n,outElastic:n=>n===0||n===1?n:Math.pow(2,-10*n)*Math.sin((n*10-.75)*(We/3))+1,outBounce:n=>n<1/2.75?7.5625*n*n:n<2/2.75?7.5625*(n-=1.5/2.75)*n+.75:n<2.5/2.75?7.5625*(n-=2.25/2.75)*n+.9375:7.5625*(n-=2.625/2.75)*n+.984375,arc:n=>Math.sin(n*Math.PI)},_i={now:0,dt:0,speed:1,frame:0},Ju=new Set,oc=new Set,_p=new Set;function jg(n,e){for(let t of[...n]){if(!n.has(t))continue;t.t+=e;let i=t.dur>0?Math.min(1,t.t/t.dur):1;t.fn&&t.fn(t.ease(i),i),i>=1&&(n.delete(t),t.res())}}function Qg(n){let e=n*_i.speed;_i.dt=e,_i.now+=e,_i.frame++,jg(Ju,e),jg(oc,e);for(let t of[..._p])t(e,_i.now)}function Da(n,e,t=st.io2){return new Promise((i,s)=>Ju.add({t:0,dur:n,fn:e,ease:t,res:i,rej:s}))}var zt=n=>Da(n,null,st.lin);function dt(n,e,t=st.io2){let i,s=new Promise(r=>{i={t:0,dur:n,fn:e,ease:t,res:r},oc.add(i)});return s.stop=()=>{oc.delete(i)&&i.res()},s}var Ks=n=>dt(n,null,st.lin);function Mp(){let n=[...Ju];Ju.clear();for(let e of n)e.rej(new La)}function Kg(){let n=[...oc];oc.clear();for(let e of n)e.res()}function ju(n){return _p.add(n),()=>_p.delete(n)}var ci=class{constructor(e=0,t=180,i=14){this.x=e,this.v=0,this.to=e,this.k=t,this.d=i}kick(e){this.v+=e}set(e){this.x=this.to=e,this.v=0}update(e){let t=Math.min(e,.1);for(;t>0;){let i=Math.min(t,.008333333333333333);this.v+=(-this.k*(this.x-this.to)-this.d*this.v)*i,this.x+=this.v*i,t-=i}return this.x}},Wn=n=>n.catch(e=>{if(!(e instanceof La))throw e});var X={renderer:null,scene:null,camera:null,composer:null,bloom:null,tier:2,cap:2,w:1,h:1,dpr:1,portrait:!0,reduced:!1,software:!1,mobile:!1,hdr:!0,msaa:4,budget:1,lights:{},fps:60,ready:!1,auto:!0,lost:!1,losses:0,changes:[]},Tp=new Set,ef=new Set,rx=n=>(Tp.add(n),()=>Tp.delete(n)),of=n=>(ef.add(n),()=>ef.delete(n)),ox=1.08,X2=12,q2=6,Y2=.4,Dp=[{dpr:1,shadow:0,bloom:!1,samples:0,px:1.5},{dpr:1.5,shadow:1024,bloom:!0,samples:0,px:2.6},{dpr:2,shadow:2048,bloom:!0,samples:4,px:4}];function $2(n){let e=navigator.userAgent||"",t=/iPhone|iPad|iPod/i.test(e)||/Macintosh/i.test(e)&&navigator.maxTouchPoints>1,i=/Android/i.test(e);X.mobile=t||i,X.budget=X.mobile?.5:1;let s=window.__SK_TIER;if(s===0||s===1||s===2)return s;let r="";try{let l=n.getExtension("WEBGL_debug_renderer_info");r=l?String(n.getParameter(l.UNMASKED_RENDERER_WEBGL)):""}catch{}if(/swiftshader|llvmpipe|software|basic render/i.test(r))return X.software=!0,0;let o=navigator.deviceMemory||8,a=navigator.hardwareConcurrency||4;return i?o<=2?0:1:t||a>=4?2:1}function ax(n){let e=document.createElement("canvas").getContext("webgl2");if(!e)throw new Error("webgl2-unavailable");X.tier=$2(e);try{e.getExtension("WEBGL_lose_context")?.loseContext()}catch{}X.reduced=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches),xt.tonemapping_fragment.includes("HDR_MAX")||(xt.tonemapping_fragment=`gl_FragColor.rgb = min( gl_FragColor.rgb, vec3( ${X2.toFixed(1)} ) ); // HDR_MAX
`+xt.tonemapping_fragment);let t=new Gu({canvas:n,antialias:X.tier===0,alpha:!1,stencil:!1,powerPreference:"high-performance"});t.outputColorSpace=xn,t.toneMapping=mo,t.toneMappingExposure=ox,t.shadowMap.enabled=Dp[X.tier].shadow>0,t.shadowMap.type=po,t.setClearColor(725040,1),X.renderer=t;let i=t.getContext();X.hdr=t.extensions.has("EXT_color_buffer_float")||t.extensions.has("EXT_color_buffer_half_float"),X.msaa=0;try{let o=i.getInternalformatParameter(i.RENDERBUFFER,X.hdr?i.RGBA16F:i.RGBA8,i.SAMPLES);X.msaa=Math.min(4,o&&o.length?Math.max(...o):0)}catch{}let s=new so;s.fog=new vl(1778512,.016),X.scene=s;let r=new Jn(32,1,.1,120);return X.camera=r,ix(),Z2(),Rp(),lc(!0),window.ResizeObserver&&new ResizeObserver(()=>lc()).observe(n.parentElement||n),window.addEventListener("resize",()=>lc()),window.addEventListener("pointermove",o=>{o.pointerType==="mouse"&&(hi.px=o.clientX/window.innerWidth*2-1,hi.py=o.clientY/window.innerHeight*2-1)},{passive:!0}),document.addEventListener("visibilitychange",()=>{document.hidden?Ku=!0:(tx=performance.now(),X.lost&&nx())}),n.addEventListener("webglcontextlost",o=>{o.preventDefault(),X.lost=!0,X.losses++,ex=document.hidden||performance.now()-tx<1500,n.style.visibility="hidden",nx()}),n.addEventListener("webglcontextrestored",()=>{clearTimeout(Ap),Qu&&X.onGone&&X.onGone(!1),Qu=!1,ex||(X.cap=Math.max(0,Math.min(X.cap,X.tier-1)),X.tier=Math.min(X.tier,X.cap),X.budget*=.6),X.composer=null,X.bloom=null,er=null,bo=null,tf=null;let o=X.lights.key.shadow;o.map&&(o.map.dispose(),o.map=null);try{ix(),Rp(),X.lost=!1,sf=0,rf=0,za=-1,Dr=0,Fa=0,lc(!0),n.style.visibility=""}catch{X.lost=!0,Qu=!0,X.onGone&&X.onGone(!0)}}),X.ready=!0,X}var Ap=0,Qu=!1,ex=!1,tx=-1e9;function nx(){clearTimeout(Ap),Ap=setTimeout(()=>{X.lost&&!document.hidden&&X.onGone&&(Qu=!0,X.onGone(!0))},12e3)}function ix(){let n=new so,e=(r,o,a,l,c,h)=>{let u=new Dt(new oi(r,o),new Zt({color:new ye(a).multiplyScalar(l),side:Vn}));u.position.set(...c),u.lookAt(...h),n.add(u)},t=new Dt(new qi(20,12,20),new Zt({color:2759972,side:Pn}));n.add(t),e(20,20,16768174,.9,[0,5.9,0],[0,0,0]),e(20,12,7311334,.55,[0,0,-9.9],[0,0,0]),e(20,12,16763024,.5,[0,0,9.9],[0,0,0]),e(20,12,16757370,.35,[-9.9,0,0],[0,0,0]),e(20,12,16752522,.3,[9.9,0,0],[0,0,0]),e(20,20,5913126,.5,[0,-5.9,0],[0,0,0]),e(5,3,16774368,6,[-3,5,4],[0,0,0]),e(2.2,2.2,16769712,4.5,[3.5,4.5,1],[0,0,0]),e(1.6,1.6,12571903,5,[4,2.5,-6],[0,0,0]);let i=new Ra(X.renderer),s=i.fromScene(n,.035);X.scene.environment=s.texture,X.scene.environmentIntensity=.55,i.dispose(),n.traverse(r=>{r.isMesh&&(r.geometry.dispose(),r.material.dispose())})}function Z2(){let n=X.scene,e=X.lights;e.key=new Ol(16770756,1.95,0,.62,.85,0),e.key.position.set(-1.9,4.6,3.4),e.key.target.position.set(.1,.1,-.35),e.key.castShadow=!0,e.key.shadow.camera.near=2,e.key.shadow.camera.far=11,e.key.shadow.bias=-4e-4,e.key.shadow.normalBias=.018,e.key.shadow.radius=3.5,n.add(e.key,e.key.target),e.rim=new Ar(10336511,1.5),e.rim.position.set(2.6,3.2,-4.5),n.add(e.rim),e.fill=new Ar(16757898,.5),e.fill.position.set(3.5,1.2,3),n.add(e.fill),e.pot=new Bl(16747068,0,2.6,2),e.pot.position.set(0,.12,.2),n.add(e.pot)}function Rp(){let n=Dp[X.tier],e=X.renderer,t=n.shadow>0;if(e.shadowMap.enabled!==t&&(e.shadowMap.enabled=t,X.scene.traverse(i=>{i.material&&[].concat(i.material).forEach(s=>{s.needsUpdate=!0})})),X.lights.key.castShadow=t,t){let i=X.lights.key.shadow;i.mapSize.x!==n.shadow&&(i.mapSize.set(n.shadow,n.shadow),i.map&&(i.map.dispose(),i.map=null))}if(X.composer){try{X.composer.dispose()}catch{}X.composer=null,X.bloom=null}if(n.bloom&&X.hdr)try{let i=e.getDrawingBufferSize(new ae),s=new hn(Math.max(2,i.x),Math.max(2,i.y),{type:wn,samples:Math.min(n.samples,X.msaa)}),r=new Yu(e,s);r.setPixelRatio(1),r.addPass(new $u(X.scene,X.camera));let o=new Ia(new ae(i.x,i.y),.34,.5,1);J2(o),r.addPass(o),r.addPass(new Zu),X.composer=r,X.bloom=o}catch{X.composer=null,X.bloom=null}}function J2(n){n.highPassUniforms&&n.highPassUniforms.smoothWidth&&(n.highPassUniforms.smoothWidth.value=Y2);let e=n.materialHighPassFilter,t="vec4 texel = texture2D( tDiffuse, vUv );";!e||!e.fragmentShader.includes(t)||(e.fragmentShader=e.fragmentShader.replace(t,`${t}
			if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0, 0.0, 0.0, 1.0 );
			texel.rgb = clamp( texel.rgb, 0.0, ${q2.toFixed(1)} );`),e.needsUpdate=!0)}function cc(n,e=!0){n=yt(n,0,X.cap),n!==X.tier&&(X.changes.push({at:Math.round(performance.now()),from:X.tier,to:n,fps:Math.round(X.fps)}),X.tier=n,Rp(),lc(!0,e),sf=0,rf=0,Dr=0,Fa=0)}var Na=new ae;function lc(n,e=!0){let t=X.renderer,i=t.domElement.parentElement||t.domElement,s=Math.max(1,Math.round(i.clientWidth)),r=Math.max(1,Math.round(i.clientHeight));if(!n&&s===X.w&&r===X.h)return;let o=s/r;X.portrait=X.sized?X.portrait?o<1.15:o<=.97:o<=1.05,X.sized=!0,X.w=s,X.h=r;let a=Dp[X.tier],l=a.px*1e6*X.budget,c=Math.min(window.devicePixelRatio||1,a.dpr);s*r*c*c>l&&(c=Math.sqrt(l/(s*r))),X.dpr=c*(window.__SK_RES||1),t.getPixelRatio()!==X.dpr&&t.setPixelRatio(X.dpr),t.getSize(Na),(Na.x!==s||Na.y!==r)&&t.setSize(s,r,!1),X.composer&&(t.getDrawingBufferSize(Na),X.composer.setSize(Math.max(2,Na.x),Math.max(2,Na.y))),X.camera.aspect=s/r,X.camera.updateProjectionMatrix();for(let h of Tp)h(X);e&&nf&&!X.lost&&nS()}var Nr=new D,Cp=new D,j2=new D,hi={s:{lx:0,ly:.4,lz:0,elev:.38,azim:0,hw:1.2,hh:1,fov:32,oy:0},px:0,py:0,sx:0,sy:0,shake:0,sway:1,t:0,set(n){Object.assign(this.s,n)},go(n,e=.9,t=st.io3){let i={...this.s},s={...this.s,...n};return X.reduced&&(e=Math.min(e,.25)),dt(e,r=>{for(let o in s)this.s[o]=un(i[o],s[o],r)},t)},bump(n=1){this.shake=Math.min(1.5,this.shake+n)},update(n){let e=this.s,t=X.camera;this.t+=n,this.sx+=(this.px-this.sx)*Math.min(1,n*3),this.sy+=(this.py-this.sy)*Math.min(1,n*3);let i=X.reduced?0:this.sway,s=e.azim+(Math.sin(this.t*.23)*.012+this.sx*.03)*i,r=e.elev+(Math.sin(this.t*.31+1)*.008-this.sy*.015)*i;t.fov!==e.fov&&(t.fov=e.fov,t.updateProjectionMatrix());let o=Math.tan(vo.degToRad(e.fov)/2),a=Math.max(e.hh/o,e.hw/(o*t.aspect));if(Nr.set(Math.sin(s)*Math.cos(r),Math.sin(r),Math.cos(s)*Math.cos(r)),t.position.set(e.lx+Nr.x*a,e.ly+Nr.y*a,e.lz+Nr.z*a),t.up.set(0,1,0),t.lookAt(e.lx,e.ly,e.lz),e.oy&&(t.updateMatrixWorld(),Cp.setFromMatrixColumn(t.matrixWorld,1).multiplyScalar(-e.oy*a*o),t.position.add(Cp)),this.shake>.001){let l=this.shake*.02;t.position.x+=(Math.random()-.5)*l,t.position.y+=(Math.random()-.5)*l,this.shake*=Math.exp(-n*9)}t.updateMatrixWorld(),this.dist=a}};function Mo(n,e={}){return Nr.copy(n).project(X.camera),e.x=(Nr.x*.5+.5)*X.w,e.y=(-Nr.y*.5+.5)*X.h,e.behind=Nr.z>1,e}function af(n){let e=j2.copy(n).sub(X.camera.position).dot(Cp.set(0,0,-1).transformDirection(X.camera.matrixWorld));return X.h/(2*Math.tan(vo.degToRad(X.camera.fov)/2)*Math.max(.1,e))}var jR=new fo,QR=new Ui,KR=new ae;var wp=new Map,sx="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==",Rs=null,$i=null,ac=null,er=null,bo=null,tf=null,Pp=!1;function Q2(n){er||(er=new hn(n,n,Pp?{}:{type:X.hdr?wn:ai,samples:X.msaa}),bo=new hn(n,n,{depthBuffer:!1}),tf=new As(new wr({uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:ox}},vertexShader:`precision highp float;
        uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
        attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,fragmentShader:`precision highp float;
        uniform sampler2D tDiffuse;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        varying vec2 vUv;
        void main() {
          vec4 t = texture2D( tDiffuse, vUv );
          float a = clamp( t.a, 0.0, 1.0 );
          vec3 c = a > 0.0005 ? max( t.rgb, 0.0 ) / a : vec3( 0.0 );
          gl_FragColor = sRGBTransferOETF( vec4( ACESFilmicToneMapping( c ), a ) );
        }`,depthTest:!1,depthWrite:!1}))),er.width!==n&&(er.setSize(n,n),bo.setSize(n,n))}function tr(n,e,{size:t=200,yaw:i=.55,pitch:s=.42,zoom:r=1}={}){if(wp.has(n))return wp.get(n);if(X.lost)return sx;let o=X.renderer,a={target:o.getRenderTarget(),color:o.getClearColor(new ye),alpha:o.getClearAlpha(),shadows:o.shadowMap.enabled,auto:o.autoClear},l="",c=null;try{if(!Rs){Rs=new so;let L=new Ar(16773340,2.6);L.position.set(-2,4,3),Rs.add(L);let T=new Ar(12570879,.9);T.position.set(3,1,-2),Rs.add(T),$i=new Ys(-1,1,1,-1,.1,50),ac=document.createElement("canvas")}Rs.environment=X.scene.environment,Rs.environmentIntensity=.9,c=e(),Rs.add(c),c.updateMatrixWorld(!0);let h=new xi,u=new xi;c.traverseVisible(L=>{L.geometry&&(L.isInstancedMesh?(L.computeBoundingBox(),u.copy(L.boundingBox)):(L.geometry.boundingBox||L.geometry.computeBoundingBox(),u.copy(L.geometry.boundingBox)),h.union(u.applyMatrix4(L.matrixWorld)))}),h.isEmpty()&&h.setFromObject(c);let f=h.getCenter(new D);$i.position.set(f.x+Math.sin(i)*Math.cos(s)*10,f.y+Math.sin(s)*10,f.z+Math.cos(i)*Math.cos(s)*10),$i.lookAt(f),$i.updateMatrixWorld(!0);let d=1/0,p=-1/0,x=1/0,m=-1/0,g=$i.matrixWorldInverse.copy($i.matrixWorld).invert(),_=new D;for(let L=0;L<8;L++)_.set(L&1?h.max.x:h.min.x,L&2?h.max.y:h.min.y,L&4?h.max.z:h.min.z).applyMatrix4(g),d=Math.min(d,_.x),p=Math.max(p,_.x),x=Math.min(x,_.y),m=Math.max(m,_.y);let v=Math.max(p-d,m-x,.01)*.5/r*1.06,y=(d+p)/2,S=(x+m)/2;$i.left=y-v,$i.right=y+v,$i.top=S+v,$i.bottom=S-v,$i.updateProjectionMatrix();let M=Math.max(16,Math.round(t)),b=new Uint8Array(M*M*4);o.shadowMap.enabled=!1,o.autoClear=!0,o.setClearColor(0,0);for(let L=0;L<2;L++){Q2(M),o.setRenderTarget(er),o.render(Rs,$i),tf.material.uniforms.tDiffuse.value=er.texture,o.setRenderTarget(bo),tf.render(o),o.readRenderTargetPixels(bo,0,0,M,M,b);let T=0;for(let R=3;R<b.length&&!T;R+=28)T=b[R];if(T)break;if(Pp||L)throw new Error("no picture");Pp=!0,er.dispose(),bo.dispose(),er=null,bo=null}ac.width=ac.height=M;let w=ac.getContext("2d"),E=w.createImageData(M,M),C=M*4;for(let L=0;L<M;L++)E.data.set(b.subarray((M-1-L)*C,(M-L)*C),L*C);w.putImageData(E,0,0),l=ac.toDataURL("image/png")}catch{l=""}return o.shadowMap.enabled=a.shadows,o.autoClear=a.auto,o.setClearColor(a.color,a.alpha),o.setRenderTarget(a.target),c&&Rs&&Rs.remove(c),!l||X.lost?sx:(wp.set(n,l),l)}var Ip=0,nf=0,Ku=!1,Sp=0,za=-1;function lx(n){nf=requestAnimationFrame(lx);let e=(n-Ip)/1e3;if(Ip=n,e>0||(e=0),e>2.5?(!Ku&&++Sp>=3&&Lp()&&(za=0),e=Ku?0:.1):Sp=0,Ku=!1,!X.lost){if(za>=0){let t=za;za=-1,Sp=0,Lp()&&cc(t,!1)}Qg(e),hi.update(_i.dt);for(let t of ef)t(_i.dt);X.composer?X.composer.render():X.renderer.render(X.scene,X.camera),tS(e)}}var K2=1/25,eS=2.5,Ep=new Float32Array(512),sf=0,Fa=0,Dr=0,rf=0,Lp=()=>X.auto&&window.__SK_TIER===void 0&&!X.software&&X.tier>0;function tS(n){if(!(n>0)||(sf+=n,sf<3)||(Fa+=n,Dr<Ep.length&&(Ep[Dr++]=n),!(Fa>=6||Fa>=eS&&Dr>=12)))return;let e=Ep.slice(0,Dr).sort()[Dr>>1];if(X.fps=1/e,Fa=0,Dr=0,!Lp()||e<=K2){rf=0;return}(e>1/12||++rf>=2)&&(za=e>1/6?0:X.tier-1)}function cx(){nf||(Ip=performance.now(),nf=requestAnimationFrame(lx))}function nS(){if(!X.lost){hi.update(0);for(let n of ef)n(0);X.composer?X.composer.render():X.renderer.render(X.scene,X.camera)}}var iS={night:1317434,cream:16773590,gold:16763196,berry:16735610,mint:3526836,sky:6080767,wood:13208139,woodDark:9067051,steel:13226457,ink:1774640,white:16777215,leaf:5226314},hx=new Map,Cs=(n,e)=>{let t=hx.get(n);return t||(t=e(),hx.set(n,t)),t},nr=n=>typeof n=="number"?n:new ye(n).getHex();var hc=(n,e)=>{let t=new ye(n);return e>=0?t.lerp(new ye(16777215),e):t.lerp(new ye(0),-e)};function ir(n,e,t,{srgb:i=!0,repeat:s=!1,aniso:r=4}={}){let o=document.createElement("canvas");o.width=n,o.height=e,t(o.getContext("2d"),n,e);let a=new Mr(o);return a.colorSpace=i?xn:Ai,s&&(a.wrapS=a.wrapT=Gs),a.anisotropy=r,a}function cf(n,e,t,i=2,s={}){let r=document.createElement("canvas");r.width=n,r.height=e;let o=r.getContext("2d",{willReadFrequently:!0});t(o,n,e);let a=o.getImageData(0,0,n,e),l=o.createImageData(n,e),c=(u,f)=>a.data[((f+e)%e*n+(u+n)%n)*4]/255;for(let u=0;u<e;u++)for(let f=0;f<n;f++){let d=(c(f+1,u)-c(f-1,u))*i,p=(c(f,u+1)-c(f,u-1))*i,x=Math.hypot(d,p,1),m=(u*n+f)*4;l.data[m]=(-d/x*.5+.5)*255,l.data[m+1]=(p/x*.5+.5)*255,l.data[m+2]=(1/x*.5+.5)*255,l.data[m+3]=255}o.putImageData(l,0,0);let h=new Mr(r);return h.colorSpace=Ai,h.wrapS=h.wrapT=Gs,h.anisotropy=s.aniso||4,h}var lf={},zp={oak:["oak.jpg",!0],oakN:["oak_n.jpg",!1],oakArm:["oak_arm.jpg",!1],fleeceN:["fleece_n.jpg",!1],parquet:["parquet.jpg",!0],plasterN:["plaster_n.jpg",!1]};function fx(n="assets/tex/",e){let t=new xa,i=Object.keys(zp),s=0;return Promise.all(i.map(r=>new Promise(o=>{let[a,l]=zp[r],c=t.load(n+a,()=>{s++,e&&e(s/i.length),o()},void 0,()=>{s++,e&&e(s/i.length),o()});c.colorSpace=l?xn:Ai,c.wrapS=c.wrapT=Gs,c.anisotropy=8,lf[r]=c})))}function dx(n){if(!lf[n]){let[e,t]=zp[n],i=new xa().load("assets/tex/"+e);i.colorSpace=t?xn:Ai,i.wrapS=i.wrapT=Gs,i.anisotropy=8,lf[n]=i}return lf[n]}function zr(n,e,t,i=0){let s=dx(n).clone();return s.repeat.set(e,t),s.rotation=i,s.needsUpdate=!0,s}function Np(n,e,t,i){return n.onBeforeCompile=s=>{s.uniforms.uFuzz={value:dx("fleeceN")},s.uniforms.uFuzzScale={value:e},s.uniforms.uFuzzAmt={value:t},s.uniforms.uFuzzMottle={value:i},s.vertexShader=s.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vObj;
varying vec3 vObjN;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vObj = position;
vObjN = normal;`),s.fragmentShader=s.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vObj;
varying vec3 vObjN;
uniform sampler2D uFuzz;
uniform float uFuzzScale;
uniform float uFuzzAmt;
uniform float uFuzzMottle;
uniform mat3 normalMatrix;`).replace("#include <color_fragment>",`#include <color_fragment>
        vec3 gw = abs( vObjN ); gw = gw * gw; gw /= ( gw.x + gw.y + gw.z + 1e-4 );
        vec3 gq = vObj * uFuzzScale;
        vec2 gxy = texture2D( uFuzz, gq.xy ).xy * 2.0 - 1.0;
        vec2 gyz = texture2D( uFuzz, gq.yz ).xy * 2.0 - 1.0;
        vec2 gzx = texture2D( uFuzz, gq.zx ).xy * 2.0 - 1.0;
        gxy += ( texture2D( uFuzz, gq.xy * 3.7 + 0.31 ).xy * 2.0 - 1.0 ) * 0.6;
        gyz += ( texture2D( uFuzz, gq.yz * 3.7 + 0.31 ).xy * 2.0 - 1.0 ) * 0.6;
        gzx += ( texture2D( uFuzz, gq.zx * 3.7 + 0.31 ).xy * 2.0 - 1.0 ) * 0.6;
        vec3 grain = vec3( gxy.x, gxy.y, 0.0 ) * gw.z + vec3( 0.0, gyz.x, gyz.y ) * gw.x + vec3( gzx.y, 0.0, gzx.x ) * gw.y;
        diffuseColor.rgb *= 1.0 + ( grain.x + grain.y + grain.z ) * uFuzzMottle;`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
normal = normalize( normal + normalMatrix * grain * uFuzzAmt );`)},n.customProgramCacheKey=()=>`grain:${e}:${t}:${i}`,n}var O={plush(n,{rim:e=.3,grain:t=.5}={}){return Cs(`plush:${nr(n)}:${e}:${t}`,()=>Np(new tn({color:n,roughness:1,metalness:0,sheen:.85,sheenRoughness:.42,sheenColor:hc(n,e).multiplyScalar(.75)}),9,t*5,.5))},felt(n){return Cs(`felt:${nr(n)}`,()=>Np(new tn({color:n,roughness:1,sheen:.3,sheenRoughness:.8,sheenColor:hc(n,.25).multiplyScalar(.5)}),16,.45,.12))},gloss(n,{rough:e=.28,coat:t=1,coatRough:i=.12}={}){return Cs(`gloss:${nr(n)}:${e}:${t}:${i}`,()=>new tn({color:n,roughness:e,metalness:0,clearcoat:t,clearcoatRoughness:i}))},skin(n,{rough:e=.5,coat:t=.35}={}){return Cs(`skin:${nr(n)}:${e}:${t}`,()=>new tn({color:n,roughness:e,clearcoat:t,clearcoatRoughness:.35,sheen:.25,sheenRoughness:.6,sheenColor:hc(n,.4)}))},matte(n,e=.85){return Cs(`matte:${nr(n)}:${e}`,()=>new vi({color:n,roughness:e,metalness:0}))},crumb(n){return Cs(`crumb:${nr(n)}`,()=>Np(new vi({color:n,roughness:.95}),9,.9,.3))},metal(n=iS.steel,e=.3){return Cs(`metal:${nr(n)}:${e}`,()=>new vi({color:n,roughness:e,metalness:1}))},glass(n=16777215,e=.22){return Cs(`glass:${nr(n)}:${e}`,()=>new tn({color:n,roughness:.04,metalness:0,transparent:!0,opacity:e,envMapIntensity:1.6,depthWrite:!1,clearcoat:1}))},glow(n,e=2){return Cs(`glow:${nr(n)}:${e}`,()=>{let t=new Zt({color:new ye(n).multiplyScalar(e)});return t.toneMapped=!0,t})},lamp(n,e,t=1.5){return new vi({color:n,emissive:e,emissiveIntensity:t,roughness:.5})},eye(){return Cs("eye",()=>new tn({color:788239,roughness:.1,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:.45}))}};function z(n,e,{x:t=0,y:i=0,z:s=0,rx:r=0,ry:o=0,rz:a=0,s:l=1,sx:c,sy:h,sz:u,shadow:f=!0,receive:d=!1,name:p}={}){let x=new Dt(n,e);return x.position.set(t,i,s),x.rotation.set(r,o,a),x.scale.set(c??l,h??l,u??l),x.castShadow=f,x.receiveShadow=d,p&&(x.name=p),x}function Fe(n=[],e={}){let t=new gt;for(let u of n)u&&t.add(u);let{x:i=0,y:s=0,z:r=0,rx:o=0,ry:a=0,rz:l=0,s:c=1,name:h}=e;return t.position.set(i,s,r),t.rotation.set(o,a,l),t.scale.setScalar(c),h&&(t.name=h),t}var ux=new Map,U={ball(n,e=n,t=n,i=28){return wo(`ball:${n}:${e}:${t}:${i}`,()=>new qt(1,i,Math.round(i*.7)).scale(n,e,t))},capsule(n,e,t=14){return wo(`cap:${n}:${e}:${t}`,()=>new ao(n,e,6,t))},cyl(n,e,t,i=28,s=!1){return wo(`cyl:${n}:${e}:${t}:${i}:${s}`,()=>new Ei(n,e,t,i,1,s))},cone(n,e,t=24){return wo(`cone:${n}:${e}:${t}`,()=>new Tl(n,e,t))},torus(n,e,t=28,i=12,s=Math.PI*2){return wo(`torus:${n}:${e}:${t}:${i}:${s}`,()=>new yi(n,e,i,t,s))},box(n,e,t){return wo(`box:${n}:${e}:${t}`,()=>new qi(n,e,t))},disc(n,e=28){return wo(`disc:${n}:${e}`,()=>new Ms(n,e))},lathe(n,e=32){return new ho(n.map(t=>new ae(t[0],t[1])),e)}};function wo(n,e){let t=ux.get(n);return t||(t=e(),ux.set(n,t)),t}var Fr=[{id:"bunny",en:"Bunny",zh:"\u5C0F\u5154",likes:["soup","smoothie","stew"]},{id:"monkey",en:"Monkey",zh:"\u5C0F\u7334",likes:["smoothie","pancakes","fruitSalad"]},{id:"pig",en:"Piggy",zh:"\u5C0F\u732A",likes:["pizza","soup","toast"]},{id:"panda",en:"Panda",zh:"\u718A\u732B",likes:["rice","noodles","mushroomRice"]},{id:"cat",en:"Kitty",zh:"\u5C0F\u732B",likes:["noodles","pizza","tomatoNoodles"]},{id:"bear",en:"Bear",zh:"\u5C0F\u718A",likes:["pancakes","rice","cornSoup"]},{id:"fox",en:"Fox",zh:"\u5C0F\u72D0\u72F8",likes:["stew","pizza","noodles"]},{id:"frog",en:"Froggy",zh:"\u5C0F\u9752\u86D9",likes:["cornSoup","soup","rice"]},{id:"penguin",en:"Penguin",zh:"\u5C0F\u4F01\u9E45",likes:["fruitSalad","smoothie","noodles"]},{id:"puppy",en:"Puppy",zh:"\u5C0F\u72D7",likes:["toast","rice","pizza"]},{id:"elephant",en:"Ellie",zh:"\u5C0F\u8C61",likes:["mushroomRice","pancakes","soup"]},{id:"unicorn",en:"Unicorn",zh:"\u72EC\u89D2\u517D",likes:["tomatoNoodles","smoothie","pancakes"]}],Ur={carrot:{en:"Carrot",zh:"\u80E1\u841D\u535C",c:16747050},tomato:{en:"Tomato",zh:"\u756A\u8304",c:15286586},banana:{en:"Banana",zh:"\u9999\u8549",c:16769126},strawberry:{en:"Strawberry",zh:"\u8349\u8393",c:16732013},milk:{en:"Milk",zh:"\u725B\u5976",c:16643818},bread:{en:"Bread",zh:"\u9762\u5305",c:14723162},cheese:{en:"Cheese",zh:"\u5976\u916A",c:16763196},rice:{en:"Rice",zh:"\u7C73\u996D",c:16249315},egg:{en:"Egg",zh:"\u9E21\u86CB",c:16765514},corn:{en:"Corn",zh:"\u7389\u7C73",c:16765503},noodles:{en:"Noodles",zh:"\u9762\u6761",c:16110992},fish:{en:"Fish",zh:"\u9C7C",c:7321576},mushroom:{en:"Mushroom",zh:"\u8611\u83C7",c:13212267},honey:{en:"Honey",zh:"\u8702\u871C",c:16098851},salt:{en:"Salt",zh:"\u76D0",c:16777215},herb:{en:"Herbs",zh:"\u9999\u8349",c:5814599},lemon:{en:"Lemon",zh:"\u67E0\u6AAC",c:16769357},ice:{en:"Ice",zh:"\u51B0\u5757",c:12577535},cherry:{en:"Cherry",zh:"\u6A31\u6843",c:14229046},sock:{en:"Sock",zh:"\u889C\u5B50",c:8031487},duck:{en:"Rubber duck",zh:"\u5C0F\u9E2D\u5B50",c:16765503}},px=["carrot","tomato","banana","strawberry","milk","bread","cheese","rice","egg","corn","noodles","fish","mushroom","honey"],mx=["salt","herb","lemon","ice","cherry"],So=["sock","duck"],Eo=[{id:"soup",en:"Carrot soup",zh:"\u80E1\u841D\u535C\u6C64",needs:["carrot","tomato"],fix:["salt","herb"],soup:15764028,tune:"twinkle"},{id:"smoothie",en:"Fruit smoothie",zh:"\u6C34\u679C\u5976\u6614",needs:["banana","strawberry","milk"],fix:["ice","cherry"],soup:16753600,tune:"mary"},{id:"pizza",en:"Pizza",zh:"\u62AB\u8428",needs:["bread","tomato","cheese"],fix:["herb","salt"],soup:15901002,tune:"macdonald"},{id:"rice",en:"Egg fried rice",zh:"\u86CB\u7092\u996D",needs:["rice","egg","corn"],fix:["salt","herb"],soup:16179872,tune:"row"},{id:"noodles",en:"Fish noodles",zh:"\u9C7C\u6C64\u9762",needs:["noodles","fish","mushroom"],fix:["lemon","herb"],soup:15653284,tune:"london"},{id:"pancakes",en:"Honey pancakes",zh:"\u8702\u871C\u677E\u997C",needs:["egg","milk","honey"],fix:["cherry","lemon"],soup:16241801,tune:"frere"},{id:"stew",en:"Veggie stew",zh:"\u852C\u83DC\u7096\u9505",needs:["carrot","corn","mushroom"],fix:["herb","salt"],soup:14256701,tune:"spider"},{id:"cornSoup",en:"Corn soup",zh:"\u7389\u7C73\u6D53\u6C64",needs:["corn","milk","egg"],fix:["salt","herb"],soup:16769162,tune:"ode"},{id:"fruitSalad",en:"Fruit salad",zh:"\u6C34\u679C\u6C99\u62C9",needs:["strawberry","banana","honey"],fix:["lemon","cherry"],soup:16756904,tune:"bingo"},{id:"toast",en:"Cheese toast",zh:"\u5976\u916A\u5410\u53F8",needs:["bread","cheese","egg"],fix:["salt","herb"],soup:15975786,tune:"muffin"},{id:"mushroomRice",en:"Mushroom rice",zh:"\u8611\u83C7\u996D",needs:["rice","mushroom","cheese"],fix:["herb","salt"],soup:15324848,tune:"hot"},{id:"tomatoNoodles",en:"Tomato noodles",zh:"\u756A\u8304\u9E21\u86CB\u9762",needs:["noodles","tomato","egg"],fix:["herb","lemon"],soup:15759954,tune:"yankee"}],hf=n=>Eo.find(e=>e.id===n),To=n=>Fr.find(e=>e.id===n),gx=["bunny","monkey","pig","panda","cat","bear"],Fp=["soup","smoothie","pizza","rice","noodles","pancakes"],uf=[["friend","fox"],["dish","stew"],["friend","frog"],["dish","cornSoup"],["friend","penguin"],["dish","fruitSalad"],["friend","puppy"],["dish","toast"],["friend","elephant"],["dish","mushroomRice"],["friend","unicorn"],["dish","tomatoNoodles"]],Zi=6,Ao=24,xx=[{id:"chef",en:"Chef hat",zh:"\u53A8\u5E08\u5E3D"},{id:"party",en:"Party hat",zh:"\u6D3E\u5BF9\u5E3D"},{id:"crown",en:"Crown",zh:"\u7687\u51A0"},{id:"flower",en:"Flower",zh:"\u5C0F\u82B1"},{id:"propeller",en:"Propeller cap",zh:"\u7AF9\u873B\u8713\u5E3D"},{id:"wizard",en:"Wizard hat",zh:"\u9B54\u6CD5\u5E3D"},{id:"bunny",en:"Bunny ears",zh:"\u5154\u8033\u6735"},{id:"star",en:"Star boppers",zh:"\u661F\u661F\u53D1\u7B8D"}],Or=[{id:"red",en:"Red pot",zh:"\u7EA2\u9505",c:15026239},{id:"blue",en:"Blue pot",zh:"\u84DD\u9505",c:4161509},{id:"mint",en:"Mint pot",zh:"\u8584\u8377\u9505",c:4180387},{id:"yellow",en:"Sunny pot",zh:"\u592A\u9633\u9505",c:16103458},{id:"pink",en:"Pink pot",zh:"\u7C89\u7EA2\u9505",c:15755174},{id:"purple",en:"Purple pot",zh:"\u7D2B\u8272\u9505",c:9067760}],yx=[{id:"duck",en:"Rubber duck",zh:"\u5C0F\u9EC4\u9E2D"},{id:"cactus",en:"Cactus",zh:"\u4ED9\u4EBA\u638C"},{id:"rocket",en:"Rocket",zh:"\u5C0F\u706B\u7BAD"},{id:"snowglobe",en:"Snow globe",zh:"\u96EA\u82B1\u7403"},{id:"teapot",en:"Teapot",zh:"\u8336\u58F6"},{id:"fishbowl",en:"Goldfish",zh:"\u5C0F\u91D1\u9C7C"},{id:"cupcake",en:"Cupcake",zh:"\u7EB8\u676F\u86CB\u7CD5"},{id:"rainbow",en:"Rainbow",zh:"\u5F69\u8679"},{id:"car",en:"Toy car",zh:"\u5C0F\u6C7D\u8F66"},{id:"starlamp",en:"Star lamp",zh:"\u661F\u661F\u706F"},{id:"dino",en:"Dinosaur",zh:"\u5C0F\u6050\u9F99"},{id:"balloon",en:"Balloon",zh:"\u6C14\u7403"}],Ua=[["toy","duck"],["hat","party"],["pot","blue"],["toy","rocket"],["hat","crown"],["toy","cupcake"],["pot","mint"],["toy","dino"],["hat","flower"],["toy","fishbowl"],["pot","yellow"],["toy","rainbow"],["hat","propeller"],["toy","car"],["toy","cactus"],["pot","pink"],["hat","wizard"],["toy","snowglobe"],["toy","teapot"],["hat","bunny"],["pot","purple"],["toy","starlamp"],["hat","star"],["toy","balloon"]],Up={twinkle:[0,0,4,4,5,5,4,-1,3,3,2,2,1,1,0,-1],mary:[2,1,0,1,2,2,2,-1,1,1,1,-1,2,4,4,-1],macdonald:[3,3,3,0,1,1,0,-1,5,5,4,4,3,-1],row:[0,0,0,1,2,-1,2,1,2,3,4,-1],london:[4,5,4,3,2,3,4,-1,1,2,3,-1,2,3,4,-1],frere:[0,1,2,0,0,1,2,0,2,3,4,-1,2,3,4,-1],spider:[0,0,0,1,2,2,2,1,0,1,2,0,-1],ode:[2,2,3,4,4,3,2,1,0,0,1,2,2,1,1,-1],bingo:[0,3,3,0,0,1,1,0,0,3,3,4,4,5,3,-1],muffin:[0,3,3,4,5,3,3,2,1,4,4,3,2,0,-1],hot:[2,1,0,-1,2,1,0,-1,0,0,0,0,1,1,1,1,2,1,0,-1],yankee:[0,0,1,2,0,2,1,-1,0,0,1,2,0,-1]},ff=["ask","pick","stir","taste","share"],df={en:{title:"Starlight Kitchen",sub:"Cook with Bobo for hungry friends",play:"Play",loading:"Getting the kitchen ready\u2026",level:"Chef level",tapStart:"Tap to start",book:"My book",next:"Next friend",again:"Play more",home:"Home",steps:{ask:"Ask",pick:"Pick",stir:"Stir",taste:"Taste",share:"Share"},yes:"Yes",no:"No",peek:"Peek",tabFriends:"Friends",tabDishes:"Recipes",tabThings:"Treasures",hats:"Hats for Bobo",pots:"Pots",toys:"Windowsill toys",locked:"A surprise",newFriend:"A new friend!",newDish:"A new recipe!",newHat:"A new hat for Bobo!",newPot:"A new pot!",newToy:"A new toy!",bonus:"A golden star!",daily:"The moon left you 3 stars!",sleepyTitle:"The kitchen is sleepy",sleepy:"See you tomorrow, little chef!",grownHold:"Grown-ups: hold to keep playing",gradTitle:"Star Chef!",grad:"The whole town is shining.",noGl:"This game needs 3D graphics (WebGL), and this browser or device has it switched off.",noGl2:"Try another browser, or turn on hardware acceleration.",gone:"The picture went away.",gone2:"Please close the game and open it again.",rotate:"Tip: turn the screen sideways for a bigger kitchen",gButton:"Grown-ups",gHold:"Hold for grown-ups",gTitle:"For grown-ups",gClose:"Close",gIntro:"Every dish follows the same five steps. They are the thinking loop from the AI-academy infographic, shrunk to a four-year-old's size: start from a real need, build from parts, work with a helper but keep your own judgment, test, then share widely.",gPlay:"In the game",gIdea:"The idea",gRows:[["Your child taps the hungry friend to hear the wish. Sometimes Bobo guesses first, and guesses wrong.","Start from a real need. Ask the person; do not assume. Defining the problem is the scarce skill."],["Match the food to the recipe card. The same fourteen foods come back in twelve different dishes.","Break a problem into parts. Skills are blocks you can recombine."],["Bobo the robot offers an ingredient and your child decides: yes or no. Then your child stirs while Bobo heats.","Work with an AI helper, and check its work. Judgment matters more than the tool."],["One friend tastes first. Something is missing, so add it and taste again.","Test with one real user before you scale. Feedback beats guessing."],["Bobo remembers the recipe and makes plates for everyone, then for the town. A window lights up.","Automate, then amplify. One good result becomes many."]],gTalkTitle:"Talk about it afterwards",gTalk:["What did our friend want? How did we find out?","Was Bobo right every time? How did you know?","What was missing after the first taste?","Who helped us cook for everyone?"],gSettings:"Settings",gLang:"Language",gVoice:"Voices",gMusic:"Music",gCaptions:"Words on screen",gLimit:"Bedtime reminder",gLimitOff:"Off",gMin:"min",gLimitNote:'After this much play, the kitchen "gets sleepy" at the end of a dish and says goodnight. No streaks, no timers, nothing is lost by stopping.',gQuality:"Graphics",gAuto:"Auto",gLow:"Simple",gHigh:"Best",on:"On",off:"Off",gReset:"Start over",gResetAsk:"Erase all stars, friends and presents?",gResetYes:"Yes, erase",gResetNo:"Keep them",gProgress:"Progress so far",gDishes:"dishes cooked",gCredits:"Credits",credits:'Music: "Carefree" and "Life of Riley" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0). Wood and fabric surface scans: Poly Haven (CC0). Lettering: Fredoka (SIL Open Font License). Voices: synthetic speech made with Kokoro-82M (Apache-2.0), not recordings of people. 3D engine: three.js (MIT).',gShare:"Share this game"},zh:{title:"\u661F\u5149\u53A8\u623F",sub:"\u548C\u6CE2\u6CE2\u4E00\u8D77\uFF0C\u4E3A\u997F\u809A\u5B50\u7684\u670B\u53CB\u505A\u996D",play:"\u5F00\u59CB",loading:"\u53A8\u623F\u6B63\u5728\u51C6\u5907\u2026",level:"\u53A8\u5E08\u7B49\u7EA7",tapStart:"\u70B9\u4E00\u4E0B\u5F00\u59CB",book:"\u6211\u7684\u5C0F\u4E66",next:"\u4E0B\u4E00\u4F4D\u670B\u53CB",again:"\u518D\u73A9\u4E00\u4F1A\u513F",home:"\u56DE\u5BB6",steps:{ask:"\u95EE",pick:"\u9009",stir:"\u6405",taste:"\u5C1D",share:"\u5206"},yes:"\u5BF9",no:"\u4E0D\u5BF9",peek:"\u770B\u4E00\u773C",tabFriends:"\u670B\u53CB",tabDishes:"\u83DC\u8C31",tabThings:"\u5B9D\u8D1D",hats:"\u6CE2\u6CE2\u7684\u5E3D\u5B50",pots:"\u9505",toys:"\u7A97\u53F0\u73A9\u5177",locked:"\u60CA\u559C",newFriend:"\u65B0\u670B\u53CB\u6765\u4E86\uFF01",newDish:"\u65B0\u83DC\u8C31\uFF01",newHat:"\u6CE2\u6CE2\u7684\u65B0\u5E3D\u5B50\uFF01",newPot:"\u4E00\u53E3\u65B0\u9505\uFF01",newToy:"\u65B0\u73A9\u5177\uFF01",bonus:"\u4E00\u9897\u91D1\u8272\u7684\u661F\u661F\uFF01",daily:"\u6708\u4EAE\u9001\u7ED9\u4F60 3 \u9897\u661F\u661F\uFF01",sleepyTitle:"\u53A8\u623F\u56F0\u4E86",sleepy:"\u660E\u5929\u89C1\uFF0C\u5C0F\u53A8\u5E08\uFF01",grownHold:"\u5BB6\u957F\uFF1A\u6309\u4F4F\u53EF\u4EE5\u7EE7\u7EED\u73A9",gradTitle:"\u661F\u661F\u5927\u53A8\uFF01",grad:"\u6574\u5EA7\u5C0F\u57CE\u90FD\u4EAE\u4E86\u3002",noGl:"\u8FD9\u4E2A\u6E38\u620F\u9700\u8981 3D \u56FE\u5F62\uFF08WebGL\uFF09\uFF0C\u4F46\u8FD9\u4E2A\u6D4F\u89C8\u5668\u6216\u8BBE\u5907\u628A\u5B83\u5173\u6389\u4E86\u3002",noGl2:"\u6362\u4E00\u4E2A\u6D4F\u89C8\u5668\uFF0C\u6216\u8005\u6253\u5F00\u786C\u4EF6\u52A0\u901F\u8BD5\u8BD5\u3002",gone:"\u753B\u9762\u4E0D\u89C1\u4E86\u3002",gone2:"\u8BF7\u5173\u6389\u6E38\u620F\uFF0C\u518D\u91CD\u65B0\u6253\u5F00\u3002",rotate:"\u5C0F\u63D0\u793A\uFF1A\u628A\u5C4F\u5E55\u6A2A\u8FC7\u6765\uFF0C\u53A8\u623F\u66F4\u5927",gButton:"\u5BB6\u957F",gHold:"\u5BB6\u957F\u8BF7\u6309\u4F4F",gTitle:"\u7ED9\u7238\u7238\u5988\u5988",gClose:"\u5173\u95ED",gIntro:"\u6BCF\u9053\u83DC\u90FD\u8D70\u540C\u6837\u7684\u4E94\u6B65\u3002\u8FD9\u4E94\u6B65\u6765\u81EA\u90A3\u5F20\u201CAI \u5B66\u5E9C\u201D\u4FE1\u606F\u56FE\u91CC\u7684\u601D\u8003\u95ED\u73AF\uFF0C\u7F29\u6210\u4E86\u56DB\u5C81\u5B69\u5B50\u7684\u5927\u5C0F\uFF1A\u4ECE\u771F\u5B9E\u9700\u6C42\u51FA\u53D1\uFF0C\u7528\u6A21\u5757\u642D\u5EFA\uFF0C\u548C\u5E2E\u624B\u534F\u4F5C\u4F46\u4FDD\u7559\u81EA\u5DF1\u7684\u5224\u65AD\uFF0C\u5148\u9A8C\u8BC1\uFF0C\u518D\u5927\u8303\u56F4\u5206\u4EAB\u3002",gPlay:"\u6E38\u620F\u91CC",gIdea:"\u80CC\u540E\u7684\u60F3\u6CD5",gRows:[["\u5B69\u5B50\u70B9\u4E00\u70B9\u997F\u809A\u5B50\u7684\u670B\u53CB\uFF0C\u542C\u542C\u5B83\u60F3\u5403\u4EC0\u4E48\u3002\u6709\u65F6\u5019\u6CE2\u6CE2\u4F1A\u62A2\u5148\u731C\uFF0C\u800C\u4E14\u731C\u9519\u3002","\u4ECE\u771F\u5B9E\u9700\u6C42\u51FA\u53D1\u3002\u53BB\u95EE\uFF0C\u800C\u4E0D\u662F\u53BB\u731C\u3002\u771F\u6B63\u7A00\u7F3A\u7684\u662F\u5B9A\u4E49\u95EE\u9898\u7684\u80FD\u529B\u3002"],["\u7167\u7740\u83DC\u8C31\u5361\u627E\u98DF\u6750\u3002\u540C\u6837\u7684\u5341\u56DB\u79CD\u98DF\u6750\uFF0C\u4F1A\u51FA\u73B0\u5728\u5341\u4E8C\u9053\u4E0D\u540C\u7684\u83DC\u91CC\u3002","\u628A\u95EE\u9898\u62C6\u6210\u5C0F\u5757\u3002\u80FD\u529B\u662F\u53EF\u4EE5\u91CD\u7EC4\u7684\u6A21\u5757\u3002"],["\u673A\u5668\u4EBA\u6CE2\u6CE2\u9012\u6765\u4E00\u6837\u98DF\u6750\uFF0C\u7531\u5B69\u5B50\u51B3\u5B9A\uFF1A\u5BF9\uFF0C\u8FD8\u662F\u4E0D\u5BF9\u3002\u7136\u540E\u5B69\u5B50\u6405\u62CC\uFF0C\u6CE2\u6CE2\u52A0\u70ED\u3002","\u548C AI \u5E2E\u624B\u4E00\u8D77\u5DE5\u4F5C\uFF0C\u4E5F\u8981\u68C0\u67E5\u5B83\u505A\u7684\u4E8B\u3002\u5224\u65AD\u529B\u6BD4\u5DE5\u5177\u66F4\u91CD\u8981\u3002"],["\u5148\u8BA9\u4E00\u4F4D\u670B\u53CB\u5C1D\u4E00\u53E3\u3002\u5C11\u4E86\u70B9\u4EC0\u4E48\uFF0C\u5C31\u52A0\u4E0A\u518D\u5C1D\u3002","\u5148\u7528\u4E00\u4E2A\u771F\u5B9E\u7528\u6237\u9A8C\u8BC1\uFF0C\u518D\u53BB\u653E\u5927\u3002\u53CD\u9988\u80DC\u8FC7\u731C\u6D4B\u3002"],["\u6CE2\u6CE2\u8BB0\u4F4F\u4E86\u83DC\u8C31\uFF0C\u7ED9\u6BCF\u4F4D\u670B\u53CB\u505A\u4E00\u4EFD\uFF0C\u518D\u9001\u7ED9\u5168\u57CE\u3002\u4E00\u6247\u7A97\u4EAE\u4E86\u8D77\u6765\u3002","\u5148\u81EA\u52A8\u5316\uFF0C\u518D\u653E\u5927\u3002\u4E00\u4E2A\u597D\u7ED3\u679C\u53D8\u6210\u5F88\u591A\u4E2A\u3002"]],gTalkTitle:"\u73A9\u5B8C\u53EF\u4EE5\u804A\u4E00\u804A",gTalk:["\u670B\u53CB\u60F3\u5403\u4EC0\u4E48\uFF1F\u6211\u4EEC\u662F\u600E\u4E48\u77E5\u9053\u7684\uFF1F","\u6CE2\u6CE2\u6BCF\u6B21\u90FD\u8BF4\u5BF9\u4E86\u5417\uFF1F\u4F60\u662F\u600E\u4E48\u77E5\u9053\u7684\uFF1F","\u7B2C\u4E00\u6B21\u5C1D\u7684\u65F6\u5019\uFF0C\u8FD8\u5C11\u4E86\u4EC0\u4E48\uFF1F","\u662F\u8C01\u5E2E\u6211\u4EEC\u7ED9\u5927\u5BB6\u505A\u996D\u7684\uFF1F"],gSettings:"\u8BBE\u7F6E",gLang:"\u8BED\u8A00",gVoice:"\u914D\u97F3",gMusic:"\u97F3\u4E50",gCaptions:"\u5C4F\u5E55\u6587\u5B57",gLimit:"\u7761\u89C9\u63D0\u9192",gLimitOff:"\u5173",gMin:"\u5206\u949F",gLimitNote:"\u73A9\u591F\u8FD9\u4E48\u4E45\u4EE5\u540E\uFF0C\u505A\u5B8C\u4E00\u9053\u83DC\u53A8\u623F\u4F1A\u201C\u56F0\u4E86\u201D\uFF0C\u548C\u5B69\u5B50\u8BF4\u665A\u5B89\u3002\u6CA1\u6709\u8FDE\u7EED\u7B7E\u5230\uFF0C\u6CA1\u6709\u5012\u8BA1\u65F6\uFF0C\u505C\u4E0B\u6765\u4E0D\u4F1A\u5931\u53BB\u4EFB\u4F55\u4E1C\u897F\u3002",gQuality:"\u753B\u8D28",gAuto:"\u81EA\u52A8",gLow:"\u7B80\u6D01",gHigh:"\u6700\u4F73",on:"\u5F00",off:"\u5173",gReset:"\u91CD\u65B0\u5F00\u59CB",gResetAsk:"\u6E05\u9664\u6240\u6709\u661F\u661F\u3001\u670B\u53CB\u548C\u793C\u7269\u5417\uFF1F",gResetYes:"\u662F\u7684\uFF0C\u6E05\u9664",gResetNo:"\u7559\u7740",gProgress:"\u76EE\u524D\u7684\u8FDB\u5EA6",gDishes:"\u9053\u83DC\u5DF2\u5B8C\u6210",gCredits:"\u81F4\u8C22",credits:"\u97F3\u4E50\uFF1AKevin MacLeod\uFF08incompetech.com\uFF09\u7684 \u201CCarefree\u201D \u548C \u201CLife of Riley\u201D\uFF0C\u4EE5\u77E5\u8BC6\u5171\u4EAB\u7F72\u540D 4.0 \u534F\u8BAE\u6388\u6743\uFF08creativecommons.org/licenses/by/4.0\uFF09\u3002\u6728\u7EB9\u4E0E\u5E03\u6599\u8868\u9762\u626B\u63CF\uFF1APoly Haven\uFF08CC0\uFF09\u3002\u5B57\u4F53\uFF1AFredoka\uFF08SIL \u5F00\u653E\u5B57\u4F53\u8BB8\u53EF\uFF09\u3002\u914D\u97F3\uFF1A\u4F7F\u7528 Kokoro-82M\uFF08Apache-2.0\uFF09\u5408\u6210\u7684\u8BED\u97F3\uFF0C\u5E76\u975E\u771F\u4EBA\u5F55\u97F3\u3002 3D \u5F15\u64CE\uFF1Athree.js\uFF08MIT\uFF09\u3002",gShare:"\u5206\u4EAB\u8FD9\u4E2A\u6E38\u620F"}};var Mx="starlight-kitchen-v2",sS="starlight-kitchen-v1",Bp=()=>({v:2,lang:/^zh/i.test(typeof navigator<"u"&&navigator.language||"")?"zh":"en",voice:!0,music:!0,captions:!0,limit:15,quality:"auto",orders:0,stars:0,jar:0,chests:0,gifts:0,bonus:0,town:0,grad:!1,friends:{},dishes:{},hat:"chef",pot:"red",hats:["chef"],pots:["red"],toys:[],tier:0,clean:0,lastDay:"",days:0,last:[],queue:[]}),W=Bp(),ji={start:Date.now(),orders:0,slept:!1},Ji=(n,e,t,i=0)=>Number.isFinite(n)?Math.max(e,Math.min(t,n|0)):i,Op=(n,e)=>Array.isArray(n)?[...new Set(n.filter(t=>e.includes(t)))]:[],vx=(n,e)=>{let t={};if(n&&typeof n=="object")for(let i of e)Number.isFinite(n[i])&&n[i]>0&&(t[i]=Math.min(9999,n[i]|0));return t};function _x(n){if(!n||typeof n!="object")return;(n.lang==="en"||n.lang==="zh")&&(W.lang=n.lang);for(let s of["voice","music","captions","grad"])typeof n[s]=="boolean"&&(W[s]=n[s]);[0,10,15,20,30].includes(n.limit)&&(W.limit=n.limit),["auto","low","high"].includes(n.quality)&&(W.quality=n.quality),W.orders=Ji(n.orders,0,1e6),W.stars=Ji(n.stars,0,1e7),W.jar=Ji(n.jar,0,Zi-1),W.chests=Ji(n.chests,0,1e5),W.gifts=Ji(n.gifts,0,1e5),W.bonus=Ji(n.bonus,0,1e6),W.town=Ji(n.town,0,Ao),W.friends=vx(n.friends,Fr.map(s=>s.id)),W.dishes=vx(n.dishes,Eo.map(s=>s.id));let e=Ua.filter(s=>s[0]==="hat").map(s=>s[1]),t=Ua.filter(s=>s[0]==="pot").map(s=>s[1]),i=Ua.filter(s=>s[0]==="toy").map(s=>s[1]);W.hats=["chef",...Op(n.hats,e)],W.pots=["red",...Op(n.pots,t)],W.toys=Op(n.toys,i);for(let[s,r]of Ua.slice(0,W.gifts)){let o=s==="hat"?W.hats:s==="pot"?W.pots:W.toys;o.includes(r)||o.push(r)}W.hat=n.hat==="none"||W.hats.includes(n.hat)?n.hat:"chef",W.pot=W.pots.includes(n.pot)?n.pot:"red",W.tier=Ji(n.tier,0,3),W.clean=Ji(n.clean,0,5),W.days=Ji(n.days,0,1e5),typeof n.lastDay=="string"&&/^\d{4}-\d\d-\d\d$/.test(n.lastDay)&&(W.lastDay=n.lastDay),W.last=Array.isArray(n.last)?n.last.filter(s=>typeof s=="string").slice(-3):[],W.queue=Array.isArray(n.queue)?n.queue.filter(s=>Array.isArray(s)&&To(s[0])&&(!s[1]||hf(s[1]))).slice(0,4):[]}function rS(n){if(!(!n||typeof n!="object")&&((n.lang==="en"||n.lang==="zh")&&(W.lang=n.lang),typeof n.voice=="boolean"&&(W.voice=n.voice),typeof n.music=="boolean"&&(W.music=n.music),W.orders=Ji(n.rounds,0,1e6),W.stars=W.orders*3,W.town=Ji(n.city,0,Ao),Array.isArray(n.stickers)))for(let e of n.stickers)Fp.includes(e)&&(W.dishes[e]=1)}function bx(n){try{return JSON.parse(localStorage.getItem(n)||"null")}catch{return null}}function wx(n){Object.assign(W,Bp());let e=bx(Mx);return e?_x(e):rS(bx(sS)),n&&_x({...W,...n}),W}function Ci(){try{localStorage.setItem(Mx,JSON.stringify(W))}catch{}}function Sx(){let n={lang:W.lang,voice:W.voice,music:W.music,captions:W.captions,limit:W.limit,quality:W.quality};Object.assign(W,Bp(),n),ji.start=Date.now(),ji.orders=0,Ci()}var sr=()=>[...gx,...uf.slice(0,W.chests).filter(n=>n[0]==="friend").map(n=>n[1])],pf=()=>[...Fp,...uf.slice(0,W.chests).filter(n=>n[0]==="dish").map(n=>n[1])],Ex=n=>{let e=W.friends[n]||0;return e>=6?3:e>=3?2:e>=1?1:0},Tx=n=>{let e=W.dishes[n]||0;return e>=4?3:e>=2?2:e>=1?1:0},Ax=()=>1+Math.floor(W.stars/12);function Rx(n){let e=W.orders<1?0:W.tier;return{tier:e,tray:[4,5,6,6][e],guests:[1,2,3,4][e],memory:e>=2,check:W.orders>=2,guess:W.orders>=1}}function Cx(){if(W.orders===0&&!W.queue.length)return{friend:"bunny",dish:"soup"};let n=sr(),e=pf();for(;W.queue.length;){let[l,c]=W.queue.shift();if(!n.includes(l))continue;let h=To(l).likes.filter(u=>e.includes(u));return{friend:l,dish:c&&e.includes(c)?c:nn(h)}}let t=n.filter(l=>!W.last.includes(l));t.length||(t=n);let i=Math.min(...t.map(l=>W.friends[l]||0)),s=t.filter(l=>(W.friends[l]||0)<=i+1),r=nn(s.length?s:t),o=To(r).likes.filter(l=>e.includes(l)),a=Math.min(...o.map(l=>W.dishes[l]||0));return{friend:r,dish:nn(o.filter(l=>(W.dishes[l]||0)===a))}}function kp(n=1){return W.stars+=n,W.jar+=n,Ci(),W.jar>=Zi}var Px=()=>W.jar>=Zi;function Ix(){W.jar=Math.max(0,W.jar-Zi);let n=uf[W.chests];W.chests++;let e;if(!n)W.bonus+=3,e={kind:"bonus",n:3};else if(n[0]==="friend")W.queue.unshift([n[1],null]),e={kind:"friend",id:n[1]};else{let t=Fr.find(i=>i.likes[0]===n[1]&&sr().includes(i.id))||Fr.find(i=>i.likes.includes(n[1])&&sr().includes(i.id));t&&W.queue.unshift([t.id,n[1]]),e={kind:"dish",id:n[1]}}return Ci(),e}function Lx(){let n=Ua[W.gifts];W.gifts++;let e;if(!n)W.bonus++,e={kind:"bonus",n:1};else{let[t,i]=n;t==="hat"?(W.hats.includes(i)||W.hats.push(i),W.hat=i):t==="pot"?(W.pots.includes(i)||W.pots.push(i),W.pot=i):W.toys.includes(i)||W.toys.push(i),e={kind:t,id:i}}return Ci(),e}function Dx(n,e,t){W.orders++,ji.orders++,W.friends[n]=(W.friends[n]||0)+1,W.dishes[e]=(W.dishes[e]||0)+1,W.last=[...W.last,n].slice(-2);let i=W.town<Ao;i&&W.town++,t===0?++W.clean>=2&&(W.tier=Math.min(3,W.tier+1),W.clean=0):(t>=3&&(W.tier=Math.max(0,W.tier-1)),W.clean=0);let s=i&&W.town>=Ao&&!W.grad;return s&&(W.grad=!0),Ci(),{lit:i,townDone:s}}var Hp=()=>{let n=new Date;return`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,"0")}-${String(n.getDate()).padStart(2,"0")}`};function Nx(){return W.orders>0&&W.lastDay!==Hp()}function zx(){W.lastDay=Hp(),W.days++,Ci()}function Fx(){W.lastDay||(W.lastDay=Hp(),W.days=1,Ci())}function Ux(){return W.limit>0&&!ji.slept&&(Date.now()-ji.start)/6e4>=W.limit}function Ox(){ji.start=Date.now(),ji.slept=!1}var uc=new D;function Qi(n,e,t,i,s,r){let o=2*Math.PI*s/4,a=Math.max(r-2*s,0),l=Math.PI/4;uc.copy(e),uc[i]=0,uc.normalize();let c=.5*o/(o+a),h=1-uc.angleTo(n)/l;return Math.sign(uc[t])===1?h*c:a/(o+a)+c+c*(1-h)}var pn=class n extends qi{constructor(e=1,t=1,i=1,s=2,r=.1){let o=s*2+1;if(r=Math.min(e/2,t/2,i/2,r),super(1,1,1,o,o,o),this.type="RoundedBoxGeometry",this.parameters={width:e,height:t,depth:i,segments:s,radius:r},o===1)return;let a=this.toNonIndexed();this.index=null,this.attributes.position=a.attributes.position,this.attributes.normal=a.attributes.normal,this.attributes.uv=a.attributes.uv;let l=new D,c=new D,h=new D(e,t,i).divideScalar(2).subScalar(r),u=this.attributes.position.array,f=this.attributes.normal.array,d=this.attributes.uv.array,p=u.length/6,x=new D,m=.5/o;for(let g=0,_=0;g<u.length;g+=3,_+=2)switch(l.fromArray(u,g),c.copy(l),c.x-=Math.sign(c.x)*m,c.y-=Math.sign(c.y)*m,c.z-=Math.sign(c.z)*m,c.normalize(),u[g+0]=h.x*Math.sign(l.x)+c.x*r,u[g+1]=h.y*Math.sign(l.y)+c.y*r,u[g+2]=h.z*Math.sign(l.z)+c.z*r,f[g+0]=c.x,f[g+1]=c.y,f[g+2]=c.z,Math.floor(g/p)){case 0:x.set(1,0,0),d[_+0]=Qi(x,c,"z","y",r,i),d[_+1]=1-Qi(x,c,"y","z",r,t);break;case 1:x.set(-1,0,0),d[_+0]=1-Qi(x,c,"z","y",r,i),d[_+1]=1-Qi(x,c,"y","z",r,t);break;case 2:x.set(0,1,0),d[_+0]=1-Qi(x,c,"x","z",r,e),d[_+1]=Qi(x,c,"z","x",r,i);break;case 3:x.set(0,-1,0),d[_+0]=1-Qi(x,c,"x","z",r,e),d[_+1]=1-Qi(x,c,"z","x",r,i);break;case 4:x.set(0,0,1),d[_+0]=1-Qi(x,c,"x","y",r,e),d[_+1]=1-Qi(x,c,"y","x",r,t);break;case 5:x.set(0,0,-1),d[_+0]=Qi(x,c,"x","y",r,e),d[_+1]=1-Qi(x,c,"y","x",r,t);break}}static fromJSON(e){return new n(e.width,e.height,e.depth,e.segments,e.radius)}};function Hx(n,e=!1){let t=n[0].index!==null,i=new Set(Object.keys(n[0].attributes)),s=new Set(Object.keys(n[0].morphAttributes)),r={},o={},a=n[0].morphTargetsRelative,l=new Mt;l.morphTargetsRelative=a;let c=0;for(let h=0;h<n.length;++h){let u=n[h],f=0,d=0;if(t!==(u.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let p in u.attributes){if(!i.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have compatible attributes; make sure "'+p+'" attribute exists among all geometries, or in none of them.'),null;r[p]===void 0&&(r[p]=[]),r[p].push(u.attributes[p]),f++}if(f!==i.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of attributes."),null;if(a!==u.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let p in u.morphAttributes){if(!s.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+".  .morphAttributes must be consistent throughout all geometries."),null;if(u.morphAttributes[p].length!==n[0].morphAttributes[p].length)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have the same number of morph targets for the "'+p+'" morph attribute.'),null;o[p]===void 0&&(o[p]=[]),o[p].push(u.morphAttributes[p]),d++}if(d!==s.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of morph attributes."),null;if(e){let p;if(t)p=u.index.count;else if(u.attributes.position!==void 0)p=u.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". The geometry must have either an index or a position attribute"),null;l.addGroup(c,p,h),c+=p}}if(t){let h=0,u=[];for(let f=0;f<n.length;++f){let d=n[f].index;for(let p=0;p<d.count;++p)u.push(d.getX(p)+h);h+=n[f].attributes.position.count}l.setIndex(u)}for(let h in r){let u=Bx(r[h]);if(!u)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" attribute."),null;l.setAttribute(h,u)}for(let h in o){let u=o[h][0].length;if(u!==0){l.morphAttributes=l.morphAttributes||{},l.morphAttributes[h]=[];for(let f=0;f<u;++f){let d=[];for(let x=0;x<o[h].length;++x)d.push(o[h][x][f]);let p=Bx(d);if(!p)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" morphAttribute."),null;l.morphAttributes[h].push(p)}}}return l}function Bx(n){let e,t,i,s=-1,r=0;for(let c=0;c<n.length;++c){let h=n[c];if(e===void 0&&(e=h.array.constructor),e!==h.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(t===void 0&&(t=h.itemSize),t!==h.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(i===void 0&&(i=h.normalized),i!==h.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(s===-1&&(s=h.gpuType),s!==h.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;r+=h.count*t}let o=new e(r),a=new Vt(o,t,i),l=0;for(let c=0;c<n.length;++c){let h=n[c];if(h.isInterleavedBufferAttribute){let u=l/t;for(let f=0,d=h.count;f<d;f++)for(let p=0;p<t;p++){let x=h.getComponent(f,p);a.setComponent(f+u,p,x)}}else o.set(h.array,l);l+=h.count*t}return s!==void 0&&(a.gpuType=s),a}function Gx(n,e=1e-4){e=Math.max(e,Number.EPSILON);let t={},i=n.getIndex(),s=n.getAttribute("position"),r=i?i.count:s.count,o=0,a=Object.keys(n.attributes),l=[],c=new Map,h=[],u=["getX","getY","getZ","getW"],f=e*.5,d=Math.log10(1/e),p=Math.pow(10,d),x=f*p;for(let g=0;g<r;g++){let _=i?i.getX(g):g,v="";for(let y=0,S=a.length;y<S;y++){let M=a[y],b=n.getAttribute(M),w=b.itemSize;for(let E=0;E<w;E++)v+=`${Math.trunc(b[u[E]](_)*p+x)},`}v in t?h.push(t[v]):(l.push(_),t[v]=o,h.push(o),o++)}let m=n.clone();for(let g in n.attributes)m.setAttribute(g,kx(n.attributes[g],l,c));for(let g in n.morphAttributes)m.morphAttributes[g]=n.morphAttributes[g].map(_=>kx(_,l,c));return m.setIndex(h),m}function mf(n,e=Math.PI/3){let t=n.index?n.toNonIndexed():n,i=t.attributes.position,s=i.count,r;if(i.isBufferAttribute===!0&&i.itemSize===3&&i.normalized===!1)r=i.array;else{r=new Float64Array(s*3);for(let y=0;y<s;y++)r[3*y+0]=i.getX(y),r[3*y+1]=i.getY(y),r[3*y+2]=i.getZ(y)}let o=Math.cos(e),a=(1+1e-10)*100,l=s/3,c=new Float64Array(l*3);for(let y=0;y<l;y++){let S=9*y,M=r[S+0],b=r[S+1],w=r[S+2],E=r[S+3],C=r[S+4],L=r[S+5],T=r[S+6],R=r[S+7],P=r[S+8],F=T-E,H=R-C,B=P-L,Q=M-E,Z=b-C,ee=w-L,re=H*ee-B*Z,ve=B*Q-F*ee,Ne=F*Z-H*Q,K=1/(Math.sqrt(re*re+ve*ve+Ne*Ne)||1);c[3*y+0]=re*K,c[3*y+1]=ve*K,c[3*y+2]=Ne*K}let h=new Int32Array(s),u=new Float64Array(s*3),f=1;for(;f<s*2;)f<<=1;let d=f-1,p=new Int32Array(f),x=0;for(let y=0;y<s;y++){let S=3*y,M=Math.trunc(r[S+0]*a),b=Math.trunc(r[S+1]*a),w=Math.trunc(r[S+2]*a),E=(Math.imul(M,73856093)^Math.imul(b,19349663)^Math.imul(w,83492791))&d;for(;;){let C=p[E];if(C===0){let T=3*x;u[T+0]=M,u[T+1]=b,u[T+2]=w,p[E]=x+1,h[y]=x++;break}let L=3*(C-1);if(u[L+0]===M&&u[L+1]===b&&u[L+2]===w){h[y]=C-1;break}E=E+1&d}}let m=new Int32Array(x+1);for(let y=0;y<s;y++)m[h[y]+1]++;for(let y=0;y<x;y++)m[y+1]+=m[y];let g=new Int32Array(s),_=m.slice(0,x);for(let y=0;y<l;y++){let S=3*y;g[_[h[S+0]]++]=y,g[_[h[S+1]]++]=y,g[_[h[S+2]]++]=y}let v=new Float32Array(s*3);for(let y=0;y<l;y++){let S=3*y,M=c[S+0],b=c[S+1],w=c[S+2];for(let E=0;E<3;E++){let C=S+E,L=h[C],T=0,R=0,P=0;for(let H=m[L],B=m[L+1];H<B;H++){let Q=3*g[H],Z=c[Q+0],ee=c[Q+1],re=c[Q+2];M*Z+b*ee+w*re>o&&(T+=Z,R+=ee,P+=re)}let F=1/(Math.sqrt(T*T+R*R+P*P)||1);v[3*C+0]=T*F,v[3*C+1]=R*F,v[3*C+2]=P*F}}return t.setAttribute("normal",new Vt(v,3,!1)),t}function kx(n,e,t=new Map){let i=n.isInterleavedBufferAttribute,s=i?n.data:n,r=i?s.stride:n.itemSize,o=i?t.get(s):void 0;if(o===void 0){let l=new s.array.constructor(e.length*r);for(let c=0;c<e.length;c++)for(let h=0;h<r;h++)l[c*r+h]=s.array[e[c]*r+h];o=i?new s.constructor(l,r,s.meshPerAttribute):new n.constructor(l,n.itemSize,n.normalized,n.meshPerAttribute),o.setUsage(s.usage),i&&t.set(s,o)}let a=i?new n.constructor(o,n.itemSize,n.offset,n.normalized):o;return a.name=n.name,i||(a.gpuType=n.gpuType),a}var at=Math.PI,Nt=at*2,ka=(n,e,t)=>n+(e-n)*t,yc=(n,e=0,t=1)=>n<e?e:n>t?t:n,Ba=(n,e,t)=>{let i=yc((t-n)/(e-n));return i*i*(3-2*i)},Oa=(n,e,t)=>new ye(n).lerp(new ye(e),yc(t)),bf=n=>{let e;return()=>e===void 0?e=n():e},Is=n=>()=>{n=n+1831565813|0;let e=Math.imul(n^n>>>15,1|n);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296};function jn(n){let e=n.map((t,i)=>{let s=n[Math.max(0,i-1)],r=n[Math.min(n.length-1,i+1)];return(r[1]-s[1])/(r[0]-s[0]||1)});return t=>{let i=n.length-1;if(t<=n[0][0])return n[0][1];if(t>=n[i][0])return n[i][1];let s=0;for(;t>n[s+1][0];)s++;let r=n[s+1][0]-n[s][0],o=(t-n[s][0])/r,a=o*o,l=a*o;return(2*l-3*a+1)*n[s][1]+(l-2*a+o)*r*e[s]+(-2*l+3*a)*n[s+1][1]+(l-a)*r*e[s+1]}}var Vx=new Map,$p=(n,e)=>{let t=Vx.get(n);return t||(t=e(),Vx.set(n,t)),t},oS=(n,e)=>$p(n,()=>{let t=e.clone();return t.vertexColors=!0,t.onBeforeCompile=e.onBeforeCompile,t.customProgramCacheKey=e.customProgramCacheKey,t}),Ft={skin:(n=.5,e=.35)=>$p(`skin:${n}:${e}`,()=>new tn({vertexColors:!0,roughness:n,clearcoat:e,clearcoatRoughness:.35,sheen:.2,sheenRoughness:.6,sheenColor:new ye(16773336)})),gloss:(n=.28,e=1,t=.12)=>$p(`gloss:${n}:${e}:${t}`,()=>new tn({vertexColors:!0,roughness:n,clearcoat:e,clearcoatRoughness:t})),crumb:()=>oS("crumb",O.crumb(16777215))},Ro=()=>Ft.gloss(.34,.7,.3),aS=()=>Ft.gloss(.52,.3,.5),Br=n=>O.gloss(n,{rough:.55,coat:.25,coatRough:.5}),kr=5025599;function ie(n,e,t={}){let i=z(n,e,t);return t.order&&(i.rotation.order=t.order),i}function Jx(n,e={}){let t=Fe(n,e);return e.order&&(t.rotation.order=e.order),t}function jx(n){n.computeVertexNormals();let e=n.attributes.position,t=n.attributes.normal,i=new Map;for(let s=0;s<e.count;s++){let r=`${Math.round(e.getX(s)*2e4)},${Math.round(e.getY(s)*2e4)},${Math.round(e.getZ(s)*2e4)}`,o=i.get(r);o?o.push(s):i.set(r,[s])}for(let s of i.values())if(s.length>1){let r=0,o=0,a=0;for(let c of s)r+=t.getX(c),o+=t.getY(c),a+=t.getZ(c);let l=Math.hypot(r,o,a)||1;for(let c of s)t.setXYZ(c,r/l,o/l,a/l)}return n}function Ki(n,e=16){return new qs(n.map(t=>new ae(t[0],t[1]))).getPoints(e).map(t=>[Math.max(0,t.x),t.y])}function Wt(n,e=24,{bump:t,paint:i,arc:s}={}){let r=n.length,o=s?at/2-s[1]:0,a=s?s[1]-s[0]:Nt,l=new ho(n.map(u=>new ae(u[0],u[1])),e,o,a),c=l.attributes.position,h=u=>o+(s?u:u%e)/e*a;if(l.deleteAttribute("uv"),t)for(let u=0;u<=e;u++)for(let f=0;f<r;f++){let d=h(u),p=t(d,f,n[f][0],n[f][1]);c.setXYZ(u*r+f,p[0]*Math.sin(d),p[1],p[0]*Math.cos(d))}if(i||n.some(u=>u[2]!==void 0)){let u=new Float32Array(c.count*3),f=new ye,d=16777215,p=n.map(x=>d=x[2]??d);for(let x=0;x<=e;x++)for(let m=0;m<r;m++)f.set(i?i(h(x),m):p[m]).toArray(u,(x*r+m)*3);l.setAttribute("color",new Vt(u,3))}return jx(l)}function Gp(n,e,t,i,{cut:s=16777215,bump:r,paint:o}={}){let a=new zl(new Gn(n.map(l=>new ae(l[0],l[1]))));return a.deleteAttribute("uv"),Ve([[Wt(n,e,{arc:[t,i],bump:r,paint:o})],[a,{ry:-t,sz:-1,c:s}],[a,{ry:-i,c:s}]])}function Mf(n){let e=i=>{for(let s=1;s<n.length;s++)if(n[s][1]>=i){let r=n[s-1],o=n[s];return ka(r[0],o[0],yc((i-r[1])/(o[1]-r[1]||1e-9)))}return n[n.length-1][0]};return{r:e,at:(i,s,r=0,o)=>{let l=(e(i+.003)-e(i-.003))/.006,c=Math.hypot(1,l),h=1/c,u=-l/c,f=e(i)+h*r;return{x:f*Math.sin(s),y:i+u*r,z:f*Math.cos(s),rx:-Math.atan2(u,h),ry:s,order:"YXZ",...o}}}}function Ps(n,e,t,i,s,r=0,o){let a=i*at/2,l=Math.sin(a),c=Math.cos(a),h=l*Math.cos(s)/n,u=c/e,f=l*Math.sin(s)/n,d=Math.hypot(h,u,f);return h/=d,u/=d,f/=d,{x:n*l*Math.cos(s)+h*r,y:t+e*c+u*r,z:n*l*Math.sin(s)+f*r,dir:[h,u,f],...o}}function Wx(n,e,t,i,s,r=0,o){let a=Ps(n,e,t,i,s,r);return{x:a.x,y:a.y,z:a.z,rx:-(at/2-Math.acos(yc(a.dir[1],-1,1))),ry:at/2-s,order:"YXZ",...o}}var Co=new D,ui=new D,Xx=new D,ms=new D,gf=new D,lS=new kn,gc=new ye;function Jt(n,e,{n:t=16,m:i=10,up:s=[0,1,0],from:r=0,to:o=1,even:a=!1,blunt:l=!1,paint:c,fold:h=0}={}){let u=n instanceof ri?n:new Ti(n.map(M=>new D(M[0],M[1],M[2])),!1,"centripetal"),f=[],d=[],p=[],x=[],m=(M,b,w)=>{c&&(gc.set(c(M,b,w)),d.push(gc.r,gc.g,gc.b))};ms.set(s[0],s[1],s[2]);for(let M=0;M<=t;M++){let b=a?M/t:.5-.5*Math.cos(at*M/t),w=r+(o-r)*b;if(u.getPointAt(w,Co),u.getTangentAt(w,ui),M&&ms.applyQuaternion(lS.setFromUnitVectors(Xx,ui)),ms.addScaledVector(ui,-ms.dot(ui)),ms.lengthSq()<1e-8&&ms.set(ui.y,ui.z,ui.x).addScaledVector(ui,-(ui.x*ui.y+ui.y*ui.z+ui.z*ui.x)),ms.normalize(),gf.crossVectors(ui,ms),Xx.copy(ui),(M===0||M===t)&&(f.push(Co.x,Co.y,Co.z),m(b,0,w),!l))continue;let E=e(b,w),C=E.length?E[0]:E,L=E.length?E[1]:E;x.push(f.length/3);for(let T=0;T<i;T++){let R=T/i*Nt,P=Math.cos(R),F=Math.sin(R),H=P*L+h*Math.abs(F)*C,B=F*C;f.push(Co.x+ms.x*H+gf.x*B,Co.y+ms.y*H+gf.y*B,Co.z+ms.z*H+gf.z*B),m(b,R,w)}}let g=x[0],_=x[x.length-1],v=0,y=l?_-1:f.length/3-1;for(let M=0;M<i;M++){let b=(M+1)%i;p.push(v,g+b,g+M,y,_+M,_+b)}for(let M=0;M<x.length-1;M++)for(let b=0;b<i;b++){let w=(b+1)%i,E=x[M]+b,C=x[M]+w,L=x[M+1]+b,T=x[M+1]+w;p.push(E,C,T,E,T,L)}let S=new Mt;return S.setAttribute("position",new Oe(f,3)),c&&S.setAttribute("color",new Oe(d,3)),S.setIndex(p),S.computeVertexNormals(),S}var Zp=class extends ri{constructor(e){super(),this.f=e}getPoint(e,t=new D){let i=this.f(e);return t.set(i[0],i[1],i[2])}},cS=(n,e,t=48,i=5)=>new uo(new Zp(n),t,e,i,!0),xf=new _t,qx=new ut,Vp=new kn,hS=new kn,uS=new Oi,fS=new D,dS=new D,Wp=new D,pS=new D(0,1,0),Yx=new ye;function Ve(n){let e=0,t=0,i=!1;for(let u of n){let f=u[0];e+=f.attributes.position.count,t+=f.index?f.index.count:f.attributes.position.count,(u[1]&&u[1].c!==void 0||f.attributes.color)&&(i=!0)}let s=new Float32Array(e*3),r=new Float32Array(e*3),o=i?new Float32Array(e*3).fill(1):null,a=new(e>65535?Uint32Array:Uint16Array)(t),l=0,c=0;for(let[u,f={}]of n){let{x:d=0,y:p=0,z:x=0,rx:m=0,ry:g=0,rz:_=0,order:v="XYZ",s:y=1,sx:S,sy:M,sz:b,dir:w,c:E}=f;Vp.setFromEuler(uS.set(m,g,_,v)),w&&Vp.premultiply(hS.setFromUnitVectors(pS,Wp.set(w[0],w[1],w[2]).normalize())),xf.compose(fS.set(d,p,x),Vp,dS.set(S??y,M??y,b??y)),qx.getNormalMatrix(xf);let C=u.attributes.position,L=u.attributes.normal,T=u.attributes.color,R=C.count,P=xf.determinant()<0;E!==void 0&&Yx.set(E);for(let B=0;B<R;B++)Wp.fromBufferAttribute(C,B).applyMatrix4(xf).toArray(s,(l+B)*3),Wp.fromBufferAttribute(L,B).applyMatrix3(qx).normalize().toArray(r,(l+B)*3),o&&(E!==void 0?Yx.toArray(o,(l+B)*3):T&&(o[(l+B)*3]=T.getX(B),o[(l+B)*3+1]=T.getY(B),o[(l+B)*3+2]=T.getZ(B)));let F=u.index?u.index.array:null,H=F?F.length:R;for(let B=0;B<H;B+=3){let Q=F?F[B]:B,Z=F?F[B+1]:B+1,ee=F?F[B+2]:B+2;a[c+B]=l+Q,a[c+B+1]=l+(P?ee:Z),a[c+B+2]=l+(P?Z:ee)}l+=R,c+=H}let h=new Mt;return h.setAttribute("position",new Vt(s,3)),h.setAttribute("normal",new Vt(r,3)),o&&h.setAttribute("color",new Vt(o,3)),h.setIndex(new Vt(a,1)),h}var fc=(n,e,t)=>Ve(e.map(i=>[n,t===void 0?i:{c:t,...i}]));function Ls(n,e,{bevel:t=.008,bseg:i=2,cseg:s=12,crease:r=.75,steps:o=1,face:a,edge:l}={}){let c=new ws(n,{depth:e-t*2,steps:o,curveSegments:s,bevelEnabled:t>0,bevelThickness:t,bevelSize:t,bevelOffset:-t,bevelSegments:i});if(c.deleteAttribute("uv"),c.translate(0,0,t-e/2),mf(c,r),a!==void 0){let h=new Float32Array(c.attributes.position.count*3),u=new ye;for(let f of c.groups){u.set(f.materialIndex?l??a:a);for(let d=f.start;d<f.start+f.count;d++)u.toArray(h,d*3)}c.setAttribute("color",new Vt(h,3))}return c.clearGroups(),c}var yf=(n,e)=>n.rotateX(at/2).translate(0,e/2,0);function Qx(n){let e=new Gn,t=n.length,i=(s,r)=>new ae(s,r);for(let s=0;s<t;s++){let r=n[(s+t-1)%t],o=n[s],a=n[(s+1)%t],l=i(r[0]-o[0],r[1]-o[1]).normalize(),c=i(a[0]-o[0],a[1]-o[1]).normalize(),h=(o[2]||.01)/Math.tan(Math.acos(yc(l.dot(c),-1,1))/2),u=[o[0]+l.x*h,o[1]+l.y*h],f=[o[0]+c.x*h,o[1]+c.y*h];s===0?e.moveTo(u[0],u[1]):e.lineTo(u[0],u[1]),e.quadraticCurveTo(o[0],o[1],f[0],f[1])}return e.closePath(),e}function vf(n,e=[],{n:t=44,square:i=0,sx:s=1,sy:r=1}={}){let o=[];for(let a=0;a<t;a++){let l=a/t*Nt,c=n*ka(1,1/Math.pow(Math.cos(l)**4+Math.sin(l)**4,.25),i);for(let[h,u,f]of e)c+=n*u*Math.sin(h*l+f);o.push(new ae(Math.cos(l)*c*s,Math.sin(l)*c*r))}return new Gn(o)}function Jp(n,e){let t=new Gn,i=n/2;return t.moveTo(-i*.8,0),t.lineTo(i*.8,0),t.quadraticCurveTo(i*.9,0,i*.9,e*.1),t.lineTo(i*.86,e*.52),t.bezierCurveTo(i*1.18,e*.6,i*1.1,e,0,e),t.bezierCurveTo(-i*1.1,e,-i*1.18,e*.6,-i*.86,e*.52),t.lineTo(-i*.9,e*.1),t.quadraticCurveTo(-i*.9,0,-i*.8,0),t}function Sn(n,e=!0){let t=new xi().setFromObject(n,!0);return n.position.y-=t.min.y,e&&(n.position.x-=(t.min.x+t.max.x)/2,n.position.z-=(t.min.z+t.max.z)/2),Fe([n])}var mS=jn([[0,.12],[.12,.5],[.38,1],[.62,.88],[.86,.45],[1,.08]]),jp=jn([[0,.2],[.14,.78],[.4,1],[.68,.86],[.9,.45],[1,.1]]);function Io(n,e,{curl:t=.25,thick:i=.004,fold:s=.3,n:r=8,m:o=8,blade:a=mS}={}){return Jt([[0,0,0],[0,n*.4,-t*n*.12],[0,n*.75,-t*n*.5],[0,n,-t*n]],l=>[e*a(l),i],{n:r,m:o,up:[0,0,1],fold:s})}function rr(n,{th:e=.012,seg:t=34,n:i=12,out:s=16777215,inn:r=16777215,lip:o,band:a,floor:l=0}={}){let c=Ki(n,i),h=c[c.length-1],u=[[0,c[0][1],s]],f=p=>a&&p>a[0]&&p<a[1]?a[2]:s;c.forEach(([p,x],m)=>{if(m&&a)for(let g of[a[0],a[1]]){let _=c[m-1];if(_[1]<g&&x>=g){let v=(g-_[1])/(x-_[1]),y=ka(_[0],p,v);u.push([y,g,f(g-1e-4)],[y,g,f(g+1e-4)])}}u.push([p,x,f(x)])});let d=o??r;u.push([h[0],h[1],d]);for(let p=1;p<=3;p++){let x=p/3*at;u.push([h[0]-e/2+e/2*Math.cos(x),h[1]+e/2*Math.sin(x),d])}u.push([h[0]-e,h[1],r]);for(let p=c.length-2;p>=0&&c[p][1]>l;p--)u.push([Math.max(.001,c[p][0]-e),c[p][1],r]);return u.push([u[u.length-1][0]*.98,l,r],[0,l,r]),Wt(u,t)}function dc(n,e,t=.006,i=32){return Wt([1,.92,.78,.55,.28,0].map(s=>[n*s,e+t*(1-s*s)]),i)}var Po=(n,e,t,i)=>e+t*(1-(i/n)**2);function gS(n){let e=new fo,t=new D,i=new D(0,-1,0),s=n.map(r=>new Dt(r));return(r,o,a=0)=>{for(let l of[3e-5,-7e-5,13e-5]){e.set(t.set(r+l,2,o+l*.7),i);let c=e.intersectObjects(s,!1)[0];if(c)return c.point.y}return a}}function xS(n,e,{rings:t=12,seg:i=36,lift:s=.005}={}){return Wt([...Array(t+1)].map((r,o)=>[0,o]),i,{bump:(r,o)=>{let a=(1-o/t)*e(r);return[a,n(a*Math.sin(r),a*Math.cos(r))+(o?s:-s)]}})}function pc(n,e,t,i){let s=Is(t),r=[];for(let o=0;o<n;o++){let a=e*Math.sqrt((o+.6)/n),l=o*2.39996+s()*.6;r.push(i(a*Math.cos(l),a*Math.sin(l),a,s,o))}return r}var Xp=.017;function $x(n=6080767,e=16183524){return ie(Wt([[0,0,e],[.1,0],[.116,.004],[.17,.012],[.214,.022],[.232,.028],[.237,.033],[.233,.038],[.226,.0375,e],[.226,.0375,n],[.2,.0315,n],[.2,.0315,e],[.16,.022],[.12,.017],[0,.016]],40),aS(),{receive:!0})}function Qp(n,e,{n:t=150,seed:i=1,grain:s=.015,base:r=15854038,tints:o=[16777215,16512488,16775920]}={}){let a=[];for(let d=0;d<=8;d++){let p=d/8*at/2;a.push([n*Math.cos(p),e*Math.sin(p)])}let l=(d,p)=>1+Math.sin(at*p/8)*(.04*Math.sin(3*d+p*1.1)*Math.sin(5*d-p*.8+1)+.022*Math.sin(7*d+p*2)),c=Wt(a,24,{bump:(d,p,x,m)=>[x*l(d,p),m*l(d,p)]}),h=Is(i),u=new qt(1,5,3).scale(s,s*.42,s*.46),f=[[c,{c:r}]];for(let d=0;d<t;d++){let p=Math.min(.97,Math.acos(1-(d+.5)/t)/(at/2));f.push([u,Ps(n,e,0,p,d*2.39996+h()*.5,s*.2,{ry:h()*Nt,rx:(h()-.5)*.8,rz:(h()-.5)*.8,c:o[Math.floor(h()*o.length)]})])}return Ve(f)}var Kx=[16769167,16174448];function xc(n,e,t,i,{r:s=.01,seed:r=3,n:o=48,flat:a=.8,wav:l=.006,tints:c=Kx,a0:h=-.5,a1:u=at+.5}={}){let f=Is(r),d=[];for(let p=0;p<i;p++){let x=ka(h,u,(p+.5)/i),m=f()*Nt,g=f()*Nt,_=f()*Nt,v=6+Math.floor(f()*3),y=(f()<.5?-1:1)*(.4+f()*.3);d.push([cS(S=>{let M=S*Nt,b=x+y*Math.sin(2*M+m),w=e+l*Math.sin(v*M+g),E=n+w*Math.cos(b);return[E*Math.cos(M),t+a*w*Math.sin(b)+l*Math.cos(v*M+_),E*Math.sin(M)]},s,o),{c:c[p%c.length]}])}return d}var e1=[[0,0],[.022,.005],[.056,.048],[.089,.112],[.099,.158],[.087,.194],[.05,.212],[0,.208]],t1=n=>Oa(15212602,16738908,Ba(.165,.215,n)*.8),yS=bf(()=>{let n=Ki(e1,22),e=Mf(n),t=new qt(1,6,4).scale(.0066,.0088,.0036),i=[];[[.028,4],[.055,6],[.083,8],[.111,9],[.139,10],[.165,9],[.187,7]].forEach(([o,a],l)=>{for(let c=0;c<a;c++)i.push([t,e.at(o,(c+l%2*.5)/a*Nt+l*.37,-.0014)])});let s=Jt([[0,.207,0],[.03,.223,0],[.06,.221,0],[.088,.209,0],[.106,.208,0]],o=>[.022*Math.sin(at*o**.8)**.8+.002,.0045],{n:8,m:6,fold:.25}),r=[0,1,2,3,4,5].map(o=>[s,{ry:o*Nt/6+.3,s:1-o%2*.12}]);return r.push([Jt([[0,.2,0],[.002,.225,0],[.012,.248,.004]],o=>.0075+.002*o,{n:8,m:6})]),{body:Wt(n.map(([o,a])=>[o,a,t1(a)]),26),seeds:Ve(i),top:Ve(r)}}),vS=bf(()=>{let n=Ki(e1,10),e=Mf(n),t=new qt(1,4,2).scale(.0085,.011,.004),i=[];return[[.045,5],[.098,7],[.152,8]].forEach(([s,r],o)=>{for(let a=0;a<r;a++)i.push([t,e.at(s,(a+o%2*.5)/r*Nt,-.0012)])}),{body:Wt(n.map(([s,r])=>[s,r,t1(r)]),14).translate(0,-.105,0),seeds:Ve(i).translate(0,-.105,0)}}),n1=()=>O.skin(16771496,{rough:.5});function i1(n={}){let e=yS();return Fe([ie(e.body,Ft.skin(.36,.65)),ie(e.seeds,n1()),ie(e.top,O.skin(4564284))],n)}var _S=16248025,bS=11824182,MS=bf(()=>{let e=Ki([[.119,.104],[.116,.121],[.099,.153],[.067,.182],[.03,.197],[0,.2]],12),t=Wt([[.026,.104,15390390],[.062,.09,15390390],[.098,.087,15390390],[.113,.093,15390390],[.119,.104,15390390],...e.map(([s,r])=>[s,r,Oa(bS,13206857,Ba(.15,.2,r)*.7)])],28),i=Wt(Ki([[0,0],[.034,.001],[.043,.012],[.04,.04],[.033,.075],[.03,.108]],10).concat([[0,.108]]),20);return{cap:t,stem:i}});function qp(n=.014){let e=new Gn;return e.moveTo(-.013,.004),e.quadraticCurveTo(-.013,0,-.009,0),e.lineTo(.009,0),e.quadraticCurveTo(.013,0,.013,.004),e.lineTo(.012,.026),e.quadraticCurveTo(.03,.018,.039,.024),e.bezierCurveTo(.05,.032,.034,.066,0,.066),e.bezierCurveTo(-.034,.066,-.05,.032,-.039,.024),e.quadraticCurveTo(-.03,.018,-.012,.026),e.closePath(),Ls(e,n,{bevel:.004,cseg:8,face:16314074,edge:11562296}).translate(0,-.033,0)}function s1(n,e,t,i,{y0:s=0,deep:r=.16,a:o=16767291,b:a=15308826}={}){let l=t*4,c=[];for(let u=0;u<=l;u++)c.push([n(u/l),s+u/l*e]);let h=(u,f)=>{let d=u/Nt*i,p=Math.floor(d+1e-6)%i,x=f/4+p%2*.5;return Math.pow(Math.abs(Math.sin(at*d)*Math.sin(at*x)),.45)};return Wt(c,i*3,{bump:(u,f,d,p)=>[d*(1-r+r*h(u,f)),p],paint:(u,f)=>Oa(a,o,h(u,f)**.8)})}var wS=bf(()=>{let n=i=>{let s=i.attributes.position;for(let r=0;r<s.count;r++)s.setX(r,s.getX(r)*(1-.22*s.getZ(r)));return i},e=n(new qt(1,16,6,0,Nt,at/2,at/2)).scale(.04,.03,.052),t=n(new Ms(1,16).rotateX(-at/2)).scale(.04,1,.052);return e.deleteAttribute("uv"),t.deleteAttribute("uv"),{white:Ve([[jx(e)],[t]]),yolk:new qt(1,14,8).scale(.023,.01,.023).translate(0,.002,-.007)}});function r1(){let n=jn([[0,.008],[.04,.028],[.18,.058],[.4,.072],[.62,.062],[.82,.036],[1,.016]]),e=jn([[0,.7],[.3,.56],[1,.4]]),t=new ye(16054518),i=new ye(5944559),s=new ye(2852566),r=new ye,o=ie(Jt([[-.125,.092,0],[-.06,.094,0],[.01,.097,0],[.07,.102,0]],f=>[n(f)*e(f),n(f)],{n:22,m:14,paint:(f,d)=>r.copy(t).lerp(i,Ba(-.75,-.1,Math.cos(d))).lerp(s,Ba(.1,.9,Math.cos(d)))}),Ft.skin(.3,.8),{receive:!0}),a=2785232,l=(f,d=.012)=>Ls(Qx(f),d,{bevel:.0045,cseg:5}),c=f=>{let d=[];for(let p=0;p<=5;p++){let x=.5+p*.37;d.push([-.068+.015*Math.sin(p/5*at),.094+.0675*Math.cos(x),f*.0385*Math.sin(x)])}return[Jt(d,()=>.0032,{n:10,m:5,up:[1,0,0]}),{c:1860525}]},h=ie(Ve([[l([[0,.013,.004],[.08,.084,.014],[.054,0,.012],[.08,-.084,.014],[0,-.013,.004]],.013),{x:.06,y:.102,c:a}],[l([[-.055,-.014,.004],[-.022,.05,.012],[.05,.03,.01],[.042,-.014,.004]]),{x:-.012,y:.152,c:a}],[l([[-.02,.014,.004],[.03,.014,.004],[.024,-.03,.009]]),{x:.022,y:.06,c:a}],...[-1,1].map(f=>[l([[-.018,.012,.004],[.02,.012,.004],[.03,-.027,.009]]),{x:-.045,y:.03,z:f*.016,rx:f*.5,c:a}]),...[-1,1].map(f=>[new qt(1,12,6).scale(.027,.015,.005),{x:-.036,y:.07,z:f*.041,ry:-f*.45,rz:-.5,c:a}]),c(1),c(-1)]),Ft.skin(.4,.6)),u=(f,d,p,x,m)=>Ve([-1,1].map(g=>[f,{x:d,y:p,z:g*x,ry:-g*m}]));return[o,h,ie(u(U.ball(.0155,.0155,.006,10),-.092,.107,.0335,.3),O.gloss(16777215,{rough:.25})),ie(u(U.ball(.0095,.0095,.005,8),-.0935,.107,.0375,.3),O.eye()),ie(u(U.ball(.0032,.0032,.0025,6),-.0965,.1105,.0415,0),O.glow(16777215,1.05))]}var SS={carrot(){let n=Ki([[0,0],[.015,.003],[.027,.036],[.042,.1],[.056,.158],[.062,.188],[.055,.207],[.03,.216],[0,.217]],20),e=Mf(n),t=ie(Wt(n.map(([o,a])=>[o,a,Oa(16752693,16088082,a/.2)]),22),Ft.skin(.48,.45),{receive:!0}),i=ie(Ve([[.045,.3,1.1],[.075,1.9,.9],[.1,3.6,1],[.125,.9,1.1],[.15,2.6,.9],[.172,4.4,1],[.182,.2,.8]].map(([o,a,l])=>[new yi(e.r(o)-.0012,.0028,6,10,l),{y:o,rx:at/2,ry:a,order:"YXZ"}])),O.skin(14247178,{rough:.6})),s=(o,a,l,c,h)=>{let u=[Math.sin(a)*Math.cos(o),Math.cos(a),Math.sin(a)*Math.sin(o)],f=(d,p)=>[u[0]*l*d*p,.2+u[1]*l*d,u[2]*l*d*p];return[Jt([[0,.2,0],f(.45,.55),f(1,1)],d=>{let p=Math.sin(at*d**1.35)**.6;return[c*p+.003,c*.62*p+.003]},{n:9,m:8,up:[Math.cos(o+.01),0,Math.sin(o+.01)]}),{c:h}]},r=ie(Ve([s(0,.05,.094,.03,5223752),s(.1,.58,.088,.026,4169533),s(1.9,.62,.084,.025,6078542),s(-1.8,.62,.086,.025,4169533),s(3,.4,.07,.022,6078542)]),Ft.skin(.55,.3));return Sn(Fe([Fe([t,i,r],{rz:at/2-.23})],{ry:.22}))},tomato(){let n=Ki([[0,0],[.05,.002],[.098,.04],[.117,.096],[.106,.15],[.072,.186],[.03,.193],[0,.181]],22),e=ie(Wt(n,30,{bump:(s,r,o,a)=>[o*(1+.032*Math.cos(s*5+.4)*(a/.19)**2+.012*Math.cos(s*2)),a]}),O.gloss(15086634,{rough:.32,coat:.8,coatRough:.2}),{receive:!0}),t=Jt([[0,.184,0],[.024,.2,0],[.05,.2,0],[.076,.193,0]],s=>[.017*Math.sin(at*s**.8)**.8+.002,.0045],{n:8,m:6,fold:.25}),i=[0,1,2,3,4].map(s=>[t,{ry:s*Nt/5+.5,s:1-s%2*.1}]);return i.push([Jt([[0,.18,0],[.002,.203,0],[.009,.226,.004]],s=>.0075+.002*s,{n:8,m:6})]),Sn(Fe([e,ie(Ve(i),O.skin(4168509))],{rz:-.06}))},banana(){let t=[];for(let o=0;o<=8;o++){let a=ka(-1.12,1.12,o/8);t.push([.15*Math.sin(a),.15*(1-Math.cos(a)),0])}let i=jn([[0,.011],[.07,.0112],[.13,.0175],[.22,.034],[.4,.041],[.62,.041],[.8,.034],[.92,.02],[.975,.012],[1,.01]]),r=ie(Jt(t,o=>[i(o),i(o)*1.06],{n:26,m:10,up:[0,0,1],paint:o=>o<.02?6966310:o>.975?4863265:Oa(16766514,12172858,1-Ba(.05,.2,o)).lerp(new ye(13220148),Ba(.86,.96,o)*.7)}),Ft.skin(.45,.5),{receive:!0});return Sn(Fe([Fe([r],{rx:-.38,rz:-.1})],{ry:.3}))},strawberry(){return Sn(i1({rz:-.2,rx:.16}))},milk(){let t=ie(Wt([[0,0,16776436],[.058,0],[.07,.005],[.076,.018],[.078,.05],[.078,.078,16776436],[.078,.078,9358327],[.078,.128,9358327],[.078,.128,16776436],[.075,.15],[.064,.176],[.05,.198],[.044,.212],[.044,.224],[.05,.228],[.051,.236],[.046,.242],[0,.242]],32),Ft.gloss(.25,1,.18),{receive:!0}),i=ie(Wt([[.04,.226],[.053,.226],[.055,.232],[.055,.25],[.049,.259],[.03,.263],[0,.264]],28),O.gloss(4034534,{rough:.3,coatRough:.2}));return Fe([t,i])},bread(){let i={face:16377789,edge:12153903,cseg:10},s=Ls(Jp(.18,.17),.016*2,{bevel:.007,...i}),r=[[Ls(Jp(.18,.17),.09,{bevel:.011,...i}),{z:-.06}]],o=-.015-.016,a=0,l=0;for(let c of[.22,.46]){let h=.016*Math.sin(c),u=(h+.17*Math.cos(c)-.016*Math.sin(c)-l-.016*Math.sin(a))/Math.cos(a),f=o+.016*Math.cos(a)-u*Math.sin(a)+.17*Math.sin(c)+.016*Math.cos(c);o=f,a=c,l=h,r.push([s,{y:h,z:f,rx:-c}])}return Sn(Fe([ie(Ve(r),Ft.crumb(),{receive:!0})],{ry:.5}))},cheese(){let n=[[-.068,.072,.028],[-.004,.036,.02],[.043,.0245,.0085],[-.092,.024,.0095]],e=.007,t=Qx([[-.12,0,.012],[.125,0,.01],[-.12,.16,.012]]);for(let[h,u,f]of n){let d=new lo;d.absarc(h,u,f,0,Nt,!0),t.holes.push(d)}let i=Ls(t,.125,{bevel:e,cseg:14,steps:2}),s=i.attributes.position,r=new Float32Array(s.count*3),o=new ye(16762411),a=new ye,l=(h,[u,f])=>Math.hypot(s.getX(h)-u,s.getY(h)-f);for(let h=0;h<s.count;h+=3){let u=n.find(f=>l(h,f)<f[2]+e+1e-4&&l(h+1,f)<f[2]+e+1e-4&&l(h+2,f)<f[2]+e+1e-4);for(let f=h;f<h+3;f++)(u?a.set(15046674).lerp(gc.set(12085514),1-Math.abs(s.getZ(f))/.0625):a.copy(o)).toArray(r,f*3)}i.setAttribute("color",new Vt(r,3));let c=(h,u,f)=>[new qt(1,12,6).scale(f,.003,f),{x:-.12+.245*h+.547*3e-4,y:.16-.16*h+3e-4,z:u,rz:-.579,c:14454544}];return Sn(Fe([ie(Ve([[i],c(.36,-.02,.017),c(.66,.026,.012),c(.16,.03,.009)]),Ft.skin(.42,.5),{receive:!0})],{ry:-.4}))},rice(){let n=ie(rr([[.046,0],[.05,.01],[.066,.022],[.094,.058],[.111,.1],[.117,.132]],{th:.009,seg:30,out:4163296,inn:16775922,floor:.1}),Ft.gloss(.3,.9,.2),{receive:!0}),e=ie(Qp(.105,.072,{n:120,seed:7,grain:.012}),Ft.skin(.55,.25),{y:.122});return Fe([n,e])},egg(){let n=[];for(let e=0;e<=22;e++){let t=e/22*at;n.push([.073*Math.sin(t)*(1+.2*Math.cos(t)),.098*(1-Math.cos(t))])}return Sn(Fe([ie(Wt(n,28),O.skin(16773599,{rough:.42,coat:.3}),{receive:!0})],{rz:-.28,rx:.1}))},corn(){let n=ie(s1(jn([[0,.03],[.05,.048],[.3,.056],[.62,.052],[.86,.038],[.96,.022],[1,.004]]),.2,10,12),Ft.skin(.42,.5),{receive:!0}),e=(i,s,r)=>{let o=Math.cos(i),a=Math.sin(i),l=(c,h)=>[o*c,h,a*c];return[Jt([l(.012,-.008),l(.056,.02),l(.068,.07),l(.086,s*.8),l(.122,s)],c=>[.046*Math.sin(at*c**.85)**.7+.004,.0055],{n:10,m:8,up:[o,0,a],fold:-.4}),{c:r}]},t=ie(Ve([e(at,.12,9424466),e(at+1.95,.1,7190596),e(at-1.95,.105,8176715),[new Ei(.018,.024,.03,10),{y:-.012,c:11130986}]]),Ft.skin(.6,.25));return Sn(Fe([Fe([n,t],{rz:-(at/2-.14)})],{ry:-.3}))},noodles(){let n=xc(.076,.036,.046,9,{r:.0105,seed:5});return n.push([new yi(.076,.03,8,24).rotateX(at/2),{y:.042,sy:.8,c:14462552}]),n.push([Jt([[.03,.07,.04],[0,.105,.03],[-.03,.118,0],[-.035,.1,-.03]],()=>.0105,{n:14,m:5,up:[0,0,1]}),{c:Kx[0]}]),Sn(Fe([ie(Ve(n),Ft.skin(.5,.35),{receive:!0})]))},fish(){return Sn(Fe([Fe(r1(),{rz:.06})],{ry:.3}))},mushroom(){let{cap:n,stem:e}=MS(),t=Ft.skin(.42,.5),i=O.skin(_S,{rough:.6,coat:.15}),s=Fe([ie(e,i,{receive:!0}),ie(n,t,{receive:!0})],{x:-.022,z:-.02}),r=Sn(Fe([ie(e,i),ie(n,t)],{s:.52,rz:-.3,ry:.4}),!1);return r.position.set(.066,0,.075),Sn(Fe([s,r],{s:.93}))},honey(){let s=Ki([[.06,0],[.08,.008],[.093,.04],[.096,.09],[.09,.132],[.073,.156]],14),r=ie(Wt([[0,0,14254604],...s.map(([u,f])=>[u,f,Oa(14254604,15900691,f/.09)]),[.071,.166,16771517],[.078,.17,16771517],[.079,.186,16771517],[.073,.191,16771517],[.066,.189,16771517],[.064,.178,16771517],[.064,.178,16758318],[.052,.1835,16758318],[.032,.1875,16758318],[0,.189,16758318]],32),Ft.gloss(.32,.7,.3),{receive:!0}),o=(u,f)=>{let d=(m,g)=>[m*Math.cos(u),g,m*Math.sin(u)],p=jn([[0,.007],[.2,.0105],[.8,.0095],[.93,.013],[1,.008]]),x=jn([[0,.006],[.8,.0065],[.93,.0095],[1,.006]]);return[Jt([d(.058,.186),d(.074,.1935),d(.0825,.184),d(.082,.165),d(.092,.14),d(.0985,.14-f*.5),d(.098,.14-f)],m=>[p(m),x(m)],{n:16,m:8})]},a=.5,l=jn([[0,.009],[.3,.0042],[.75,.0042],[.92,.0098],[1,.006]]),c=ie(Ve([o(1.1,.075),o(2.5,.04),o(-.4,.05),[Jt([[.114,-.012,0],[.114,-.045,0],[.114,-.078,0]],u=>l(u),{n:12,m:8,up:[0,0,1]}),{y:.1985,ry:a}],[U.ball(.026,.011,.02,12),{x:.114*Math.cos(a),y:.191,z:-.114*Math.sin(a),ry:a}]]),O.gloss(16755484,{rough:.28,coat:.9,coatRough:.22})),h=ie(Ve([[U.capsule(.0075,.2,8),{rz:at/2,x:.015}],[U.ball(.026,.012,.012,10),{x:.114}],...[.014,.02,.0225,.02,.014].map((u,f)=>[new qt(1,12,6).scale(.0052,u,u),{x:.092+f*.011}])]),O.matte(13211226,.55),{y:.1985,ry:a});return Sn(Fe([r,c,h]))},salt(){let n=ie(Wt(Ki([[.045,0],[.058,.006],[.064,.03],[.06,.08],[.05,.125],[.04,.15],[.038,.16]],14),28),O.glass(15136511,.34)),e=ie(Wt([[0,.006],[.05,.008],[.057,.03],[.054,.075],[.048,.1],[.03,.112],[0,.106]],24),O.matte(16777215,.8)),t=ie(Wt([[.03,.15],[.043,.152],[.045,.176],[.04,.19],[.028,.2],[.012,.205],[0,.206]],24),O.metal(14015458,.5)),i=ie(Ve([[0,0],[.016,0],[.016,Nt/5],[.016,Nt*2/5],[.016,Nt*3/5],[.016,Nt*4/5]].map(([o,a])=>[U.ball(.0038,.0016,.0038,8),{x:o*Math.cos(a),z:o*Math.sin(a),y:o?.2035:.2062}])),O.matte(2764341,.6)),s=Is(4),r=ie(Ve([[.075,.5],[.09,1.1],[.07,1.7],[.085,2.4],[.1,.2],[.065,2.9],[.095,1.8]].map(([o,a])=>[U.box(.009,.009,.009),{x:o*Math.cos(a),z:o*Math.sin(a),y:.0045,ry:s()*3}])),O.gloss(16777215,{rough:.4}));return Fe([e,t,i,r,n])},herb(){let n=[5223752,3840574,6800470],e=[],t=(r,o,a,l,c,h,u)=>e.push([Io(a,l,{curl:.45,blade:jp,n:9}),{x:-Math.sin(r)*h,y:c,z:-Math.cos(r)*h,rx:-o,ry:r,order:"YXZ",c:n[u]}]);for(let r=0;r<5;r++)t(r*Nt/5+.3,1.02,.1-r%2*.012,.04,.088,.012,r%3);for(let r=0;r<3;r++)t(r*Nt/3+1.3,.5,.108,.042,.098,.006,(r+1)%3);t(.4,.08,.112,.04,.104,0,2);let i=[0,1,2,3,4].map(r=>{let o=r*Nt/5+.4,a=Math.cos(o),l=Math.sin(o);return[Jt([[a*.04,.004,l*.04],[a*.014,.045,l*.014],[a*.008,.105,l*.008]],()=>.0072,{n:6,m:6,up:[l,0,-a]})]}),s=ie(new yi(.02,.0068,6,14).rotateX(at/2),O.matte(15983295,.8),{y:.055});return Sn(Fe([ie(Ve(i),O.skin(8833370)),s,ie(Ve(e),Ft.skin(.5,.4),{receive:!0})]))},lemon(){let n=Ki([[.075,0],[.066,.042],[.042,.072],[.018,.086],[.01,.094],[0,.098]],12),e=O.skin(16769075,{rough:.5,coat:.4}),t=Wt([...n.slice().reverse().map(([l,c])=>[l,-c]),...n.slice(1)],28),i=16773758,s=16776166,r=[[Wt([[0,0,i],[.058,0,i],[.061,0,i],[.061,0,s],[.074,0,s]],28)],[U.ball(.007,.002,.007,8),{y:-.001,c:s}]];for(let l=0;l<8;l++){let c=l*Nt/8;r.push([U.box(.052,.002,.0045),{x:Math.cos(c)*.032,z:Math.sin(c)*.032,y:-6e-4,ry:-c,c:s}])}let o=Sn(Jx([ie(Wt(n,28),e),ie(Ve(r),Ft.gloss(.3,.7,.25))],{rx:-(at/2+.55),ry:-.35,order:"YXZ"}),!1);o.position.set(.06,0,.062);let a=Fe([ie(t,e,{receive:!0}),ie(Ve([[U.ball(.008,.005,.008,8),{y:.099}],[Io(.06,.02),{y:.098,rz:-1.2,rx:.5}]]),O.skin(kr))],{x:-.035,y:.075,z:-.03,rz:at/2,ry:.35});return Sn(Fe([a,o],{s:.93}))},ice(){let n=new pn(.105,.105,.105,3,.024),e=new pn(.064,.064,.064,2,.02),t=O.glass(10475263,.7),i=O.gloss(14873855,{rough:.5,coat:.3}),s=r=>Fe([ie(e,i),ie(n,t)],r);return Sn(Fe([s({x:-.058,y:.0525,z:.012,ry:.3}),s({x:.058,y:.0525,z:-.016,ry:-.45}),s({x:.004,y:.148,z:0,ry:.95,rx:.2,rz:.16})]))},cherry(){let n=Wt(Ki([[0,0],[.03,.003],[.058,.034],[.064,.066],[.054,.098],[.03,.116],[.01,.113],[0,.107]],18),24),e=O.gloss(12718892,{rough:.2,coat:1,coatRough:.1}),t=[.008,.222,0],i=o=>.0058+.0025*o*o,s=ie(Ve([[Jt([[-.0748,.098,.018],[-.064,.15,.013],[-.034,.198,.005],t],i,{n:12,m:6,up:[0,0,1]})],[Jt([[.0749,.09,-.016],[.07,.145,-.012],[.044,.195,-.005],t],i,{n:12,m:6,up:[0,0,1]})],[U.ball(.011,.008,.011,10),{x:t[0],y:t[1]+.002}]]),O.skin(8231478,{rough:.6})),r=ie(Io(.085,.028),O.skin(4564284),{x:t[0],y:t[1],rz:-1.32,rx:.15});return Sn(Fe([ie(n,e,{x:-.062,z:.018,rz:.12,receive:!0}),ie(n,e,{x:.06,z:-.016,rz:-.15,s:.93,receive:!0}),s,r]))},sock(){let n=new Ti([[-.052,.258,0],[-.05,.19,0],[-.046,.12,0],[-.04,.078,0],[-.018,.05,0],[.02,.043,0],[.07,.04,0],[.108,.042,0]].map(c=>new D(...c)),!1,"centripetal"),e=jn([[0,.05],[.12,.049],[.35,.045],[.5,.044],[.6,.048],[.72,.041],[.88,.039],[1,.036]]),t=c=>(h,u)=>{let f=u>.89?Math.sqrt(Math.max(0,1-((u-.89)/.11)**2)):1;return[e(u)*c*f,.031*c*f]},i={m:14,up:[0,0,1]},s=(c,h)=>[Jt(n,t(1.045),{...i,n:4,from:c,to:h,even:!0,blunt:!0})],r=ie(Jt(n,t(1),{...i,n:32}),O.felt(16773590),{receive:!0}),o=ie(Ve([s(.17,.225),s(.285,.34),s(.4,.455),s(.67,.72),s(.765,.815)]),O.felt(3130541)),a=ie(Ve([[Jt(n,t(1.09),{...i,n:6,from:0,to:.115,even:!0,blunt:!0})],[Jt(n,t(1.045),{...i,n:12,from:.865,to:1})],[new qt(1,16,10).scale(.04,.036,.0325),{x:-.045,y:.062,rz:.5}]]),O.felt(16735610)),l=ie(U.ball(.044,.005,.024,16),O.felt(9380928),{x:-.052,y:.2595});return Sn(Fe([r,o,a,l],{ry:-.25}))},duck(){let n=O.gloss(16567068,{rough:.4,coat:.5,coatRough:.32}),e=O.gloss(16747039,{rough:.38,coat:.6,coatRough:.25}),t=jn([[0,.012],[.12,.03],[.4,.08],[.7,.09],[.92,.065],[1,.03]]),i=jn([[0,.01],[.12,.024],[.4,.058],[.7,.066],[.92,.05],[1,.025]]),s=ie(Jt([[0,.13,-.118],[0,.082,-.075],[0,.066,0],[0,.08,.072]],h=>[t(h),i(h)],{n:18,m:16}),n,{receive:!0}),r=ie(U.ball(.064,.06,.062,24),n,{y:.168,z:.05,receive:!0}),o=ie(Ve([[U.ball(.03,.011,.03,14),{y:.158,z:.112,rx:.15}],[U.ball(.024,.008,.022,12),{y:.146,z:.105,rx:-.05}]]),e),a=ie(Ve([-1,1].map(h=>[U.ball(.0115,.013,.007,12),{x:h*.03,y:.185,z:.1005,ry:h*.5,rx:-.25,order:"YXZ"}])),O.eye()),l=ie(Ve([-1,1].map(h=>[U.ball(.0036,.0036,.003,8),{x:h*.03-.003,y:.1895,z:.107}])),O.glow(16777215,1.05)),c=ie(Ve([-1,1].map(h=>[U.ball(.018,.034,.05,14),{x:h*.083,y:.084,z:-.012,rz:h*.22,rx:-.25}])),n);return Sn(Fe([s,r,o,a,l,c],{ry:.6}))}},mc=16314595,Yp=()=>O.gloss(16096274,{rough:.4,coat:.6,coatRough:.35}),_f=()=>new qt(1,6,4).scale(.009,.003,.006),ES={soup(){let n=ie(rr([[.085,0],[.09,.012],[.125,.03],[.185,.078],[.22,.128],[.228,.152]],{out:16182489,inn:mc,band:[.108,.136,4891624],floor:.1}),Ro(),{receive:!0}),e=.208,t=.12,i=.008,s=ie(dc(e,t,i),Br(16747814),{receive:!0}),r=[];for(let l=0;l<=22;l++){let c=l/22,h=2.2+c*Nt*1.6,u=.03+c*.118;r.push([Math.cos(h)*u,Po(e,t,i,u)+.0012,Math.sin(h)*u])}let o=ie(Jt(r,l=>[.013*Math.sin(at*l)**.5+.002,.003],{n:46,m:6,even:!0}),Br(16774366)),a=ie(Ve([[Io(.075,.024),{rx:-(at/2-.3),ry:.5,order:"YXZ"}],[Io(.055,.019),{rx:-(at/2-.35),ry:2.9,order:"YXZ"}]]),O.skin(kr),{y:t+i+.003,x:.01,z:.01});return Fe([n,s,o,a])},smoothie(){let n=ie(Wt([[0,0],[.066,0],[.075,.005],[.079,.02],[.091,.16],[.108,.328],[.107,.334],[.103,.336],[.1,.332],[.085,.16],[.073,.032],[0,.028]],36),O.glass(16777215,.26)),e=16746155,t=16760272,i=ie(Wt([[0,.03,e],[.07,.03,e],[.0725,.036,e],[.0845,.16,e],[.0962,.286,e],[.0962,.286,t],[.085,.298,t],[.05,.309,t],[0,.313,t]],32),Ft.skin(.55,.3),{receive:!0}),s=[[-.03,.1,-.02],[-.005,.25,-.028],[.03,.385,-.036],[.05,.42,-.037],[.085,.436,-.036],[.125,.44,-.035]],r=ie(Jt(s,()=>.0105,{n:30,m:10,even:!0,blunt:!0,up:[0,0,1]}),O.gloss(16777215,{rough:.35})),o=ie(Ve([0,1,2,3,4,5,6,7].map(l=>[Jt(s,()=>.0113,{n:2,m:10,even:!0,blunt:!0,up:[0,0,1],from:.34+l*.08,to:.34+l*.08+.038})])),O.gloss(3130541,{rough:.35})),a=i1({x:-.086,y:.3,z:.07,s:.5,rz:.5,rx:.35});return Fe([i,r,o,a,n])},pizza(){let t=.3+Nt/8,i=.026,s=ie(Wt([[0,0],[.215,0],[.232,.004],[.238,.013],[.232,.022],[.215,.026],[0,.026]],40),O.gloss(9066032,{rough:.6,coat:.3,coatRough:.5}),{receive:!0}),r=13930552,o=15912847,a=[[0,0,r],[.19,0],[.204,.006],[.208,.02],[.2,.034],[.186,.038],[.174,.032],[.168,.02,r],[.168,.02,o],[0,.018,o]],l=[[.167,.019],[.165,.023],[.1,.0225],[0,.0225]],c=[[.156,.0225],[.153,.028],[.14,.0297],[0,.0292]],h=(_,v,y,S)=>[v<2?y*(1+.04*Math.sin(_*9+1)+.025*Math.sin(_*14+2)):y,S],u=Wt([[0,0,14234922],[.02,0,14234922],[.026,.003,12066583],[.026,.006,12066583],[.021,.009,14234922],[0,.0095,14699061]],14),f=new qt(1,8,4).scale(.02,.004,.011),d=[],p=[];for(let _=0;_<8;_++){let v=.3+(_+.5)*Nt/8,y=_%2?.122:.098;d.push({a:v,x:Math.cos(v)*y,z:Math.sin(v)*y,ry:_}),_%2?d.push({a:v,x:Math.cos(v)*.052,z:Math.sin(v)*.052,ry:_*2}):p.push({a:v,x:Math.cos(v-.12)*.055,z:Math.sin(v-.12)*.055,ry:_*1.7,rz:.15}),p.push({a:v,x:Math.cos(v+.2)*(_%2?.085:.138),z:Math.sin(v+.2)*(_%2?.085:.138),ry:_*2.3+1,rz:-.12})}let x=(_,v)=>{let y=Math.max(6,Math.round((v-_)/Nt*48)),S=M=>M.a>_&&M.a<v;return[ie(Gp(a,y,_,v,{cut:16244398}),Ft.crumb(),{y:i,receive:!0}),ie(Gp(l,y,_,v,{cut:14168863}),O.gloss(14168863,{rough:.55,coat:.2,coatRough:.5}),{y:i}),ie(Gp(c,y,_,v,{cut:16765514,bump:h}),O.gloss(16765514,{rough:.6,coat:.2,coatRough:.55}),{y:i,receive:!0}),ie(fc(u,d.filter(S)),Ft.skin(.55,.25),{y:i+.0285}),ie(fc(f,p.filter(S)),O.skin(4169533),{y:i+.032})]},m=[];for(let _=2;_<8;_++){let v=.3+_*Nt/8;m.push([U.box(.15,.002,.0035),{x:Math.cos(v)*.09,z:Math.sin(v)*.09,ry:-v}])}let g=(.3+t)/2;return Fe([s,...x(t,.3+Nt),ie(Ve(m),O.matte(14259758,.6),{y:i+.0285}),Fe(x(.3,t),{x:Math.cos(g)*.042,z:Math.sin(g)*.042,ry:-.06})])},rice(){let n=ie(rr([[.075,0],[.08,.02],[.1,.032],[.165,.08],[.205,.135],[.215,.165]],{out:14172974,inn:mc,band:[.132,.15,16509384],floor:.12}),Ro(),{receive:!0}),e=.188,t=.1,i=.152,s=ie(Qp(e,t,{n:170,seed:21,grain:.0155,base:15785134,tints:[16774358,16377528,16775914]}),Ft.skin(.55,.25),{y:i,receive:!0}),r=Is(8),o=[],a=[],l=[],c=new qt(1,10,6),h=new qt(1,8,5).scale(.012,.0095,.014),u=new Ei(.006,.006,.012,6);[[.12,.3],[.42,1.5],[.5,3.1],[.38,4.6],[.72,.6],[.76,2.3],[.7,3.9],[.74,5.4]].forEach(([f,d])=>{let p=Ps(e,t,0,f,d,.008);o.push([c,{...p,sx:.032,sy:.016,sz:.023,ry:r()*3}],[c,{...p,x:p.x+.016,z:p.z+.008,y:p.y+.004,sx:.021,sy:.014,sz:.019,ry:r()*3}],[c,{...p,x:p.x-.01,z:p.z+.014,y:p.y+.002,sx:.017,sy:.012,sz:.015,ry:r()*3}])});for(let f=0;f<16;f++)a.push([h,Ps(e,t,0,.18+.72*(f*.618%1),f*2.4+1+r()*.4,.006,{ry:r()*6})]);for(let f=0;f<12;f++)l.push([u,Ps(e,t,0,.1+.8*((f*.618+.3)%1),f*2.4+2.2+r()*.4,.006,{rx:at/2,ry:r()*6})]);return Fe([n,s,ie(Ve(o),O.skin(16768853,{rough:.55,coat:.3}),{y:i}),ie(Ve(a),O.skin(16754716,{rough:.4,coat:.5}),{y:i}),ie(Ve(l),O.skin(kr),{y:i})])},noodles(){let n=ie(rr([[.08,0],[.085,.015],[.11,.03],[.17,.075],[.215,.125],[.24,.165]],{out:2067087,inn:16774108,band:[.138,.15,16774108],floor:.1}),Ro(),{receive:!0}),e=.205,t=.128,i=.006,s=ie(dc(e,t,i),Br(14260796),{receive:!0}),r=xc(.075,.05,.146,8,{r:.0105,seed:12,flat:.42,n:40});r.push(...xc(.03,.022,.168,3,{r:.0105,seed:13,flat:.5,n:28,wav:.004}));let o=ie(Ve(r),Ft.skin(.5,.4),{receive:!0}),a=Jx(r1(),{x:-.035,y:.152,z:-.06,s:.7,rx:-.55,ry:.25,rz:.1,order:"YXZ"}),l=qp(),c=ie(Ve([[-.105,.182,.075,-1,-.7,.3],[-.03,.19,.125,-1.05,-.1,-.2],[.04,.186,.13,-1.1,.3,.25]].map(([p,x,m,g,_,v])=>[l,{x:p,y:x,z:m,rx:g,ry:_,rz:v,order:"YXZ",s:1.2}])),Ft.skin(.55,.25)),h=ie(Ve([-1,1].map(p=>[new Ei(.0062,.0042,.47,8).rotateZ(at/2),{z:p*.011,x:p*.004}])),O.gloss(14262374,{rough:.5,coat:.3}),{x:.097,y:.1785,z:.042,ry:1.02}),u=Is(31),f=new yi(.009,.004,5,8).rotateX(at/2),d=ie(Ve(pc(10,.19,5,(p,x,m)=>[f,{x:p,y:Po(e,t,i,m)+.003,z:x,ry:u()*3}]).filter((p,x)=>x>4)),O.skin(kr));return Fe([n,s,o,a,c,h,d])},pancakes(){let i=Xp,s=Wt([[0,0,12876332],[.118,0,12876332],[.14,.003,14457932],[.151,.011,16243618],[.155,.021,16243618],[.151,.031,16243618],[.14,.039,14457932],[.118,.042,14457932],[.07,.042,12876332],[0,.042,12876332]],30),o=ie(Ve([[0,0,0],[.008,-.006,1.1],[-.007,.004,2.3],[.004,.007,.7]].map(([m,g,_],v)=>[s,{x:m,z:g,ry:_,y:i+v*.04}])),Ft.crumb(),{receive:!0}),a=i+3*.04+.042,l=.004,c=.007,h=jn([[0,.012],[.3,.013],[.8,.0105],[.93,.0145],[1,.009]]),u=jn([[0,.005],[.8,.0065],[.93,.0105],[1,.007]]),f=(m,g)=>{let _=(v,y)=>[l+v*Math.cos(m),y,c+v*Math.sin(m)];return[Jt([_(.05,a+.003),_(.12,a+.003),_(.15,a-.003),_(.1605,a-.018),_(.1615,a-.03-g*.4),_(.161,a-.03-g)],v=>[h(v),u(v)],{n:18,m:8})]},d=ie(Ve([[yf(Ls(vf(.088,[[3,.1,.5],[5,.07,2],[7,.04,1]]),.008,{bevel:.003}),.008),{x:l,y:a-.001,z:c}],f(.9,.075),f(2.2,.03),f(-.35,.045),f(3.6,.012),f(4.9,.06),f(1.55,0)]),Yp(),{receive:!0}),p=ie(yf(Ls(vf(.03,[[3,.15,1]]),.006,{bevel:.0025}),.006),Yp(),{x:l+.165*Math.cos(.9),y:Xp+.006,z:c+.165*Math.sin(.9)}),x=ie(new pn(.062,.024,.062,2,.007),O.gloss(16773280,{rough:.55,coat:.2,coatRough:.5}),{x:l+.008,y:a+.017,z:c-.004,ry:.5,rz:.05});return Fe([$x(6080767),o,d,p,x])},stew(){let t=ie(rr([[.125,0],[.16,.008],[.186,.04],[.2,.1],[.202,.165]],{th:.013,out:3055219,inn:16774108,floor:.11}),Ft.gloss(.3,1,.15),{receive:!0}),i=ie(Ve([-1,1].map(x=>[new yi(.042,.014,8,14,at).rotateX(-at/2),{x:x*.193,y:.138,ry:-x*at/2}])),O.gloss(3055219,{rough:.3,coatRough:.15})),s=.187,r=.136,o=.004,a=ie(dc(s,r,o),Br(13136938),{receive:!0}),l=Ve([[new Ei(.035,.033,.028,14),{c:16747039}],[new Ei(.017,.017,.003,10),{y:.014,c:16756813}]]),c=Ve([[s1(()=>.041,.038,2,10,{y0:-.019})],[new Ei(.035,.035,.039,12),{c:16767050}],[new Ei(.014,.014,.041,8),{c:16774084}]]),h=qp(.03),u=[],f=r+.006;[[-.128,-.015,.75,.3],[.1,-.09,.6,-.3],[0,.105,.9,.1],[.142,.02,.7,-.5],[-.04,-.115,.5,.2],[-.03,-.01,.85,-.2]].forEach(([x,m,g,_],v)=>u.push([l,{x,y:f+.008,z:m,rx:g,rz:_,ry:v}])),[[.045,-.03,.95,-.2],[-.09,.085,1,.25],[.095,.09,.95,-.15]].forEach(([x,m,g,_],v)=>u.push([c,{x,y:f+.016,z:m,rx:g,rz:_,ry:v*2}])),[[-.075,.03,-.75,.5,.2],[.035,.045,-.8,-.3,-.15],[-.1,-.08,-.6,.7,.1],[.085,-.02,-.7,-.6,-.2]].forEach(([x,m,g,_,v])=>u.push([h,{x,y:f+.028,z:m,rx:g,ry:_,rz:v,order:"YXZ",s:1.25}]));let d=Is(17),p=ie(Ve(pc(12,.17,9,(x,m,g)=>[_f(),{x,y:Po(s,r,o,g)+.002,z:m,ry:d()*6}])),O.skin(kr));return Fe([t,i,a,ie(Ve(u),Ft.skin(.45,.45),{receive:!0}),p])},toast(){let e=Xp+.002,t=.14,i=ie(Ls(Jp(.29,.285),.044,{bevel:.011,cseg:10,face:14722133,edge:11102252}).rotateX(-at/2).translate(0,.044/2,0),Ft.crumb(),{y:e,z:t,receive:!0}),s=e+.044,r=jn([[0,.014],[.5,.013],[.85,.016],[1,.01]]),o=(f,d)=>[Jt([[f,s+.003,.06],[f,s+.003,t-.012],[f,s-.008,t+.002],[f,s-.02-d*.5,t+.004],[f,s-.02-d,t+.003]],p=>[r(p),.0065],{n:12,m:8})],a=ie(Ve([[yf(Ls(vf(.118,[[3,.04,1],[5,.03,2]],{square:.75}),.012,{bevel:.005}),.012),{y:s-.002,z:-.004}],o(-.06,.012),o(.02,.02),o(.085,.004)]),Br(16758062),{receive:!0}),l=ie(yf(Ls(vf(.082,[[2,.08,.4],[3,.09,2],[5,.05,1]]),.013,{bevel:.006}),.013),O.gloss(16513006,{rough:.5,coat:.3,coatRough:.45}),{x:.008,y:s+.009,z:-.012,receive:!0}),c=ie(U.ball(.036,.026,.036,20),O.gloss(16754975,{rough:.2,coat:1,coatRough:.1}),{x:0,y:s+.024,z:-.006}),h=Is(23),u=ie(Ve([[-.05,.03],[.06,-.05],[.045,.04],[-.045,-.055],[-.07,-.01],[.07,.005]].map(([f,d])=>[_f(),{x:f,y:s+.0225,z:d,ry:h()*6,s:.8}])),O.skin(4169533));return Fe([$x(16763196),i,a,l,c,u])},tomatoNoodles(){let n=ie(rr([[.08,0],[.085,.012],[.125,.032],[.185,.085],[.215,.135],[.222,.16]],{out:8378813,inn:mc,floor:.1}),Ro(),{receive:!0}),e=.202,t=.126,i=.006,s=ie(dc(e,t,i),Br(15091743),{receive:!0}),r=xc(.07,.05,.146,8,{r:.0105,seed:44,flat:.45,n:44});r.push(...xc(.028,.02,.17,3,{r:.0105,seed:45,flat:.5,n:28,wav:.004}));let o=ie(Ve(r),Ft.skin(.5,.4),{receive:!0}),a=new qt(1,12,8).scale(.036,.022,.024),l=ie(fc(a,[[.15,0,.3],[-.14,.06,1.2],[-.1,-.13,2.2],[.07,-.15,.9],[.02,.165,2.8],[-.165,-.04,.2]].map(([_,v,y])=>({x:_,y:t+.012,z:v,ry:y,rz:.2}))),O.gloss(15086634,{rough:.32,coat:.7,coatRough:.25})),c=wS(),h=[{x:-.03,y:.204,z:.04,ry:.6,rx:.4,rz:.12}],u=ie(fc(c.white,h),O.gloss(16776696,{rough:.35,coat:.5,coatRough:.3})),f=ie(fc(c.yolk,h),O.gloss(16756767,{rough:.25,coat:.8,coatRough:.2})),d=Is(51),p=new qt(1,10,6),x=[];[[.105,.178,.075],[.085,.176,-.07],[-.1,.176,-.055],[0,.182,-.115],[-.12,.168,.09]].forEach(([_,v,y])=>x.push([p,{x:_,y:v,z:y,sx:.03,sy:.016,sz:.022,ry:d()*3}],[p,{x:_+.016,y:v+.004,z:y+.008,sx:.02,sy:.014,sz:.018,ry:d()*3}]));let m=new yi(.009,.004,5,8).rotateX(at/2),g=ie(Ve(pc(10,.185,7,(_,v,y)=>[m,{x:_,y:Po(e,t,i,y)+.003,z:v,ry:d()*3}]).filter((_,v)=>v>4)),O.skin(kr));return Fe([n,s,o,l,u,f,ie(Ve(x),O.skin(16768853,{rough:.55,coat:.3})),g])},cornSoup(){let e=ie(rr([[.08,0],[.085,.012],[.12,.03],[.168,.075],[.186,.125],[.187,.156]],{out:10192104,inn:mc,floor:.1}),Ro(),{receive:!0}),t=ie(Ve([-1,1].map(p=>[new yi(.042,.014,8,14,at),{x:p*.183,y:.108,rz:-p*at/2}])),O.gloss(10192104,{rough:.34,coat:.7,coatRough:.3})),i=.17,s=.126,r=.006,o=ie(dc(i,s,r),Br(16769146),{receive:!0}),a=new qt(1,8,5).scale(.013,.009,.016),l=Is(61),c=ie(Ve(pc(18,.15,3,(p,x,m)=>[a,{x:p,y:Po(i,s,r,m)+.003,z:x,ry:l()*6}])),O.skin(16758812,{rough:.4,coat:.6})),h=(p,x,m)=>{let g=[];for(let _=0;_<=4;_++){let v=p+(_/4-.5)*m,y=x+.012*Math.sin(_*1.7+p);g.push([Math.cos(v)*y,Po(i,s,r,y)+.0015,Math.sin(v)*y])}return[Jt(g,_=>[.008*Math.sin(at*_)**.6+.0015,.0022],{n:12,m:6})]},u=ie(Ve([h(.4,.08,1.1),h(2.3,.11,.8),h(4.1,.07,1.2),h(5.5,.125,.6),h(3.2,.035,1.6)]),Br(16775384)),f=ie(Ve(pc(9,.14,14,(p,x,m)=>[_f(),{x:p,y:Po(i,s,r,m)+.002,z:x,ry:l()*6}])),O.skin(kr)),d=ie(Ve([[new qt(1,14,8).scale(.036,.012,.027),{x:.07,y:.136,z:.06,ry:-.6}],[Jt([[.085,.134,.07],[.13,.15,.1],[.185,.176,.137],[.235,.186,.17]],p=>[.012+.003*p,.0055],{n:10,m:8})]]),O.gloss(16777215,{rough:.3,coatRough:.2}));return Fe([e,t,o,c,u,f,d])},fruitSalad(){let n=[[.098,0],[.105,.008],[.094,.018],[.05,.03],[.036,.05],[.044,.072],[.1,.094],[.165,.13],[.2,.168],[.207,.198]],e=ie(rr(n,{n:20,th:.011,out:16752058,inn:mc,floor:.14}),Ro(),{receive:!0}),t=vS(),i=.15,s=.072,r=.19,o=[],a=[],l=[],c=16767034,h=16773570,u=Ve([[Wt([[0,0,h],[.03,0,h],[.034,.0015,c],[.038,.006,c],[.038,.014,c],[.034,.0185,c],[.03,.02,h],[0,.02,h]],14)],...[0,1,2].map(w=>[new qt(1,5,3).scale(.0045,.0015,.0028),{x:Math.cos(w*Nt/3)*.007,y:.0205,z:Math.sin(w*Nt/3)*.007,ry:-w*Nt/3,c:10119983}])]).translate(0,-.01,0),f=(w,E)=>({rx:at/2,ry:w,order:"YXZ",s:.5,...E}),d=w=>{o.push([t.body,w]),a.push([t.seeds,w])};for(let w=0;w<6;w++){let E=.52+w*Nt/6;w%2?d(Ps(i,s,r,.52,E,.026,f(w*1.9+.4))):l.push([u,Ps(i,s,r,.5,E,.014,{rx:.2,ry:w,s:1.15})])}for(let w=0;w<8;w++){let E=.13+w*Nt/8;w%2?d(Ps(i,s,r,.85,E,.016,f(w*2.3))):l.push([u,Ps(i,s,r,.85,E,.012,{rx:-.15,ry:w*2,s:1.15})])}let p=Ve(l),x=new qt(1,18,9,0,Nt,0,at/2).scale(i-.006,s-.004,i-.006).translate(0,r-.002,0),m=gS([Ve(o),p,x]),g=Mf(Ki(n,20)),_=jn([[0,.014],[.5,.012],[.88,.0135],[1,.0075]]),v=jn([[0,.006],[.85,.006],[.94,.0085],[1,.005]]),y=(w,E)=>{let C=R=>w+.14*Math.sin(R*60+w*3)*Math.min(1,(.2-R)*25),L=[];for(let R=.04;R<(E?.188:.162);R+=.006)L.push([R,Math.max(m(Math.cos(C(R))*R,Math.sin(C(R))*R,r)+.003,E&&R>.15?.2:0)]);let T=L.map((R,P)=>[R[0],Math.max(R[1],(L[Math.max(0,P-1)][1]+R[1]+L[Math.min(L.length-1,P+1)][1])/3)]);return E&&T.push([.201,.2065],[.2115,.197],[g.r(.197-E*.5)+.0045,.197-E*.5],[g.r(.197-E)+.0045,.197-E]),[Jt(T.map(([R,P])=>[Math.cos(C(R))*R,P,Math.sin(C(R))*R]),R=>[_(R),v(R)],{n:28,m:6})]},S=w=>.52+(w+.5)*Nt/6,M=ie(Ve([[xS(m,w=>.064+.007*Math.sin(3*w+1),{rings:5,seg:24,lift:.006})],y(S(0),.05),y(S(1),.028),y(S(2),0),y(S(3),0),y(S(4),0),y(S(5),.012)]),Yp(),{receive:!0});d({x:.004,y:m(0,0)+.036,z:.004,rx:at-.25,rz:.22,s:.5});let b=ie(Ve([[Io(.062,.024,{blade:jp}),{rx:-.95,ry:.4,order:"YXZ"}],[Io(.05,.02,{blade:jp}),{rx:-1.05,ry:2.7,order:"YXZ"}]]),O.skin(kr),{x:.05,y:m(.05,-.03)+.003,z:-.03});return Fe([e,ie(x,O.skin(16771504,{rough:.7,coat:.1})),ie(Ve(o),Ft.skin(.36,.65),{receive:!0}),ie(Ve(a),n1()),ie(p,Ft.skin(.5,.4),{receive:!0}),M,b])},mushroomRice(){let n=ie(rr([[.08,0],[.085,.014],[.12,.032],[.18,.082],[.212,.13],[.22,.158]],{out:10115636,inn:16773852,band:[.128,.142,15980968],floor:.12}),Ro(),{receive:!0}),e=.188,t=.1,i=.148,s=ie(Qp(e,t,{n:150,seed:33,grain:.0155}),Ft.skin(.55,.25),{y:i,receive:!0}),r=u=>.5+.17*Math.sin(3*u+.5)+.1*Math.sin(5*u+2)+.05*Math.sin(8*u+1),o=9,a=ie(Wt([...Array(o+1)].map((u,f)=>[0,f]),36,{bump:(u,f)=>{let d=1-f/o,p=d*r(u)*at/2,x=d>.86?ka(.014,-.003,(d-.86)/.14):.014;return[(e+x)*Math.sin(p),i+(t+x)*Math.cos(p)]}}),O.gloss(16760878,{rough:.4,coat:.5,coatRough:.32}),{receive:!0}),l=qp(),c=[[.5,1.25,.35],[.56,2.2,-.4],[.52,.35,-.3],[.6,3.3,.5],[.6,5.6,-.5]].map(([u,f,d])=>[l,Wx(e,t,i,u,f,.022,{rz:d,s:1.35})]);c.push([l,Wx(e,t,i,.14,4.3,.022,{rz:.25,s:1.3})]);let h=[];for(let u=0;u<12;u++)h.push([_f(),Ps(e,t,i,.25+.7*(u*.618%1),u*2.4+.5,.016,{ry:u*1.3})]);return Fe([n,s,a,ie(Ve(c),Ft.skin(.45,.4),{receive:!0}),ie(Ve(h),O.skin(4169533))])}};var Zx=new Map;function o1(n,e,t){let i=n+":"+t,s=Zx.get(i);if(!s){try{if(!Object.prototype.hasOwnProperty.call(e,t))throw new Error("no such "+n);s=e[t]()}catch(r){console.error(`foods: could not build ${n} "${t}":`,r),s=Fe([ie(U.ball(.1,.1,.1,16),O.matte(12568268),{y:.1})])}s.name=n+"-"+t,Zx.set(i,s)}return s.clone(!0)}function wf(n){return o1("food",SS,n)}function Sf(n){return o1("dish",ES,n)}var a1={bunny:{fur:15656146,belly:16183266,muzzle:16183266,nose:16744351,inner:16757702,ears:"long",acc:["bow",16735631],cheeks:16752564,teeth:!0},monkey:{fur:10115634,belly:15976857,muzzle:15976857,nose:5911328,inner:15976857,ears:"side",face:15976857,acc:["bandana",15026239],cheeks:15765370},pig:{fur:16753594,belly:16762580,nose:16742295,inner:16746150,ears:"fold",snout:!0,acc:["bow",5224688],cheeks:16740243},panda:{fur:15525852,belly:15525852,muzzle:16118248,nose:2499883,dark:2828849,ears:"round",patches:!0,acc:["scarf",4569190],cheeks:16755130},cat:{fur:16164168,belly:16773597,muzzle:16775148,nose:16744351,inner:16757702,ears:"point",whiskers:!0,stripes:14057254,acc:["collar",9333721],cheeks:16749716},bear:{fur:11038008,belly:14461552,muzzle:15517330,nose:3810071,inner:14461552,ears:"round",acc:["scarf",16762161],cheeks:15633010,scale:1.1},fox:{fur:15759912,belly:16774632,muzzle:16774632,nose:2759451,inner:3810593,ears:"point",bigEars:!0,long:!0,tufts:!0,tail:!0,acc:["scarf",2933928],cheeks:16752762},frog:{fur:6930504,belly:15333044,ears:"none",frog:!0,acc:["bowtie",16735610],cheeks:16751759},penguin:{fur:3422792,belly:15920870,ears:"none",penguin:!0,acc:["scarf",15026239],cheeks:16753590,scale:.92},elephant:{fur:10335181,belly:13030629,inner:16168136,ears:"big",trunk:!0,acc:["bow",16762161],cheeks:16097206,scale:1.1},puppy:{fur:16046244,belly:16775144,muzzle:16775144,nose:2759451,ears:"hang",earColor:9198130,patch:9198130,tongue:!0,acc:["collar",15026239],cheeks:16751772},unicorn:{fur:15853806,belly:16249076,muzzle:16766437,nose:16748475,inner:16760280,ears:"point",horn:!0,mane:!0,long:!0,acc:["bow",11043839],cheeks:16752586}},gC=Object.keys(a1),jt=.25,TS=[.29,.255,.265],AS=-.92;function Ef(n){let e=a1[n],t=e.scale||1,i=O.plush(e.fur),s=O.plush(e.belly??e.fur),r=e.dark?O.plush(e.dark):null,o={id:n,sp:e,root:new gt,t:te(10),mood:"idle",mouth:0,talk:0,armL:0,armR:0,waveL:0,waveR:0,dance:0,beat:0,chew:0,lean:0,shakeHead:0,nodHead:0,rise:0};o.root.name="friend-"+n;let a=o.body=new gt;o.root.add(a),a.scale.setScalar(t),a.add(z(U.ball(.245,.28,.21),i,{y:.07,receive:!0})),e.belly!==void 0&&e.belly!==e.fur&&a.add(z(U.ball(.17,.2,.09),s,{y:.05,z:.135,shadow:!1}));let l=r||i,c=T=>{let R=new gt;return R.position.set(T*.215,.25,.05),e.penguin?R.add(z(U.ball(.05,.17,.095),i,{y:-.15})):(R.add(z(U.capsule(.066,.19,12),l,{y:-.14})),R.add(z(U.ball(.078,.07,.078),l,{y:-.29}))),a.add(R),R};o.aL=c(-1),o.aR=c(1),r&&a.add(z(U.ball(.25,.11,.2),r,{y:.25,shadow:!1}));let h=o.head=new gt;h.position.set(0,.34,.01),a.add(h);let u=e.frog?[.3,.22,.26]:TS;h.add(z(U.ball(u[0],u[1],u[2],36),i,{y:jt,receive:!0}));let f=(T,R)=>u[2]*Math.sqrt(Math.max(0,1-(T/u[0])**2-(R/u[1])**2)),d=(T,R,P=0)=>({x:T,y:jt+R,z:f(T,R)+P});o.eyes=[],o.arcs=[];let p=e.frog?.19:-.005,x=e.frog?.125:.112,m=(e.frog,.05);for(let T of[-1,1]){let R=new gt;e.frog?(h.add(z(U.ball(.088,.088,.088),i,{x:T*x,y:jt+.17,z:.08})),h.add(z(U.ball(.07,.07,.05),O.gloss(16777215,{rough:.2}),{x:T*x,y:jt+.185,z:.125,shadow:!1})),R.position.set(T*x,jt+.185,.16)):R.position.copy(d(T*x,p,e.face||e.patches||e.patch||e.penguin?.012:-.016)),R.add(z(U.ball(m,m*1.08,m*.62,20),O.eye(),{shadow:!1})),R.add(z(U.ball(.014,.014,.008,10),O.glow(16777215,1.05),{x:-.016,y:.02,z:m*.55,shadow:!1})),R.add(z(U.ball(.007,.007,.005,8),O.glow(16777215,.9),{x:.016,y:-.014,z:m*.58,shadow:!1})),h.add(R),o.eyes.push(R);let P=z(U.torus(.04,.011,16,8,Math.PI),O.matte(1708054,.5),{shadow:!1});P.position.copy(R.position),P.position.z+=.02,P.position.y-=.012,P.visible=!1,h.add(P),o.arcs.push(P)}let g=e.long?.13:.085,_=e.frog?-.03:-.075,v=d(0,_-.03,.012);if(e.face)for(let T of[-1,1])h.add(z(U.ball(.105,.1,.05),O.plush(e.face),{...d(T*.075,.03,-.035),shadow:!1}));if(e.muzzle!==void 0&&(h.add(z(U.ball(e.face?.14:.112,e.face?.1:.082,g),O.plush(e.muzzle),{x:0,y:jt+_,z:u[2]-.075,shadow:!1})),v={x:0,y:jt+_-.035,z:u[2]-.075+g*.93}),e.nose!==void 0&&!e.snout&&h.add(z(U.ball(.036,.027,.024,14),O.gloss(e.nose,{rough:.25}),{x:0,y:jt+_+.035,z:u[2]-.075+g+.004,shadow:!1})),e.snout){h.add(z(U.cyl(.078,.084,.06,24),O.plush(e.nose),{...d(0,-.05,.012),rx:Math.PI/2}));for(let T of[-1,1])h.add(z(U.ball(.014,.022,.008,10),O.matte(11880554,.6),{x:T*.03,y:jt-.05,z:f(0,-.05)+.044,shadow:!1}));v=d(0,-.15,.004)}if(e.penguin){for(let T of[-1,1])h.add(z(U.ball(.125,.15,.06),O.plush(15920870),{...d(T*.085,-.02,-.045),shadow:!1}));h.add(z(U.cone(.062,.12,16),O.gloss(16753707,{rough:.35}),{...d(0,-.075,.035),rx:Math.PI/2,sy:1,sz:.7})),v=d(0,-.14,0)}if(e.trunk){let T=[[0,-.03,.25],[0,-.09,.32],[0,-.16,.355],[0,-.225,.385],[0,-.25,.435],[0,-.215,.47]];o.trunk=new gt,o.trunk.position.set(0,jt,0),T.forEach((R,P)=>o.trunk.add(z(U.ball(.066-P*.0055,.066-P*.0055,.066-P*.0055,16),i,{x:R[0],y:R[1],z:R[2]}))),h.add(o.trunk),v=d(0,-.16,-.01)}e.teeth&&h.add(z(U.box(.034,.03,.012),O.gloss(16777215,{rough:.3}),{x:0,y:v.y-.012,z:v.z+.002,shadow:!1}));let y=e.frog?.15:.034;if(o.smile=z(U.torus(y,e.frog?.008:.0075,20,8,Math.PI),O.matte(2757656,.5),{...v,rz:Math.PI,shadow:!1}),e.frog&&(o.smile.position.set(0,jt-.02,f(0,-.02)-.035),o.smile.scale.set(1,.45,1),v=d(0,-.1,0)),o.open=Fe([z(U.ball(.04,.04,.016,16),O.matte(5903392,.6),{shadow:!1}),z(U.ball(.026,.018,.012,12),O.matte(16743060,.5),{y:-.018,z:.008,shadow:!1})],v),o.open.position.y-=e.teeth?.04:.012,o.open.scale.set(1,.01,1),o.open.visible=!1,!e.penguin&&!e.trunk&&h.add(o.smile),h.add(o.open),e.tongue&&h.add(z(U.ball(.024,.034,.008,12),O.matte(16743060,.5),{x:.012,y:v.y-.04,z:v.z+.004,shadow:!1})),e.cheeks)for(let T of[-1,1])h.add(z(U.ball(.045,.03,.012,14),O.felt(e.cheeks),{...d(T*.185,-.075,-.006),ry:T*.7,shadow:!1}));o.ears=[];let S=O.plush(e.earColor??e.dark??e.fur),M=e.inner!==void 0?O.felt(e.inner):null;for(let T of[-1,1]){let R=new gt;if(e.ears==="long")R.position.set(T*.11,jt+.2,-.02),R.rotation.z=-T*.16,R.add(z(U.capsule(.062,.3,14),S,{y:.2}),z(U.capsule(.034,.24,10),M,{y:.2,z:.04,shadow:!1}));else if(e.ears==="round")R.position.set(T*.205,jt+.18,-.01),R.add(z(U.ball(.095,.095,.055),S,{})),M&&R.add(z(U.ball(.055,.055,.02),M,{z:.045,shadow:!1}));else if(e.ears==="side")R.position.set(T*.285,jt+.02,-.01),R.add(z(U.ball(.09,.095,.04),S,{}),z(U.ball(.055,.06,.02),M,{z:.03,shadow:!1}));else if(e.ears==="point"){let P=e.bigEars?1.3:1;R.position.set(T*.165,jt+.17,0),R.rotation.z=-T*.28,R.add(z(U.cone(.09*P,.19*P,18),S,{y:.07*P,sz:.6})),M&&R.add(z(U.cone(.055*P,.13*P,14),M,{y:.06*P,z:.028,sz:.4,shadow:!1}))}else e.ears==="fold"?(R.position.set(T*.17,jt+.19,.03),R.rotation.set(.55,0,-T*.5),R.add(z(U.cone(.085,.15,16),S,{y:.03,sz:.45}),z(U.cone(.05,.1,12),M,{y:.02,z:.022,sz:.3,shadow:!1}))):e.ears==="hang"?(R.position.set(T*.25,jt+.12,0),R.rotation.z=T*.22,R.add(z(U.ball(.075,.17,.04),S,{y:-.13}))):e.ears==="big"&&(R.position.set(T*.25,jt+.05,-.03),R.rotation.y=-T*.45,R.add(z(U.ball(.2,.22,.035),S,{x:T*.13}),z(U.ball(.14,.16,.02),M,{x:T*.13,z:.025,shadow:!1})));R.children.length&&(h.add(R),o.ears.push({g:R,s:T,rz:R.rotation.z,rx:R.rotation.x,ry:R.rotation.y}))}if(e.patches)for(let T of[-1,1])h.add(z(U.ball(.075,.092,.03),O.plush(e.dark),{...d(T*.112,-.012,-.03),rz:T*.42,shadow:!1}));if(e.patch&&h.add(z(U.ball(.085,.095,.03),O.plush(e.patch),{...d(.112,0,-.03),rz:.3,shadow:!1})),e.whiskers)for(let T of[-1,1])for(let R=0;R<3;R++)h.add(z(U.cyl(.0028,.0028,.15,5),O.matte(16777215,.4),{x:T*.19,y:jt-.07+(R-1)*.022,z:u[2]-.05,rz:Math.PI/2+T*(R-1)*.2,ry:T*.5,shadow:!1}));if(e.stripes)for(let T=-1;T<=1;T++)h.add(z(U.ball(.017,.05,.012,10),O.plush(e.stripes),{...d(T*.055,.17-Math.abs(T)*.012,-.004),rx:-.72,rz:-T*.12,shadow:!1}));if(e.tufts)for(let T of[-1,1])h.add(z(U.ball(.07,.055,.05,14),O.plush(e.muzzle),{x:T*.19,y:jt-.115,z:.15,rz:T*.5}));if(e.tail&&(o.tail=Fe([z(U.ball(.11,.2,.11),i,{y:.16}),z(U.ball(.085,.1,.085),O.plush(15920870),{y:.31})],{x:.3,y:-.12,z:-.14,rz:-.75}),a.add(o.tail)),e.horn){let T=O.gloss(16766826,{rough:.28,coat:.8});h.add(z(U.cone(.052,.25,16),T,{x:0,y:jt+u[1]+.09,z:.09,rx:.28}));for(let R=0;R<3;R++)h.add(z(U.torus(.045-R*.012,.008,16,6),O.gloss(16773304,{rough:.3}),{x:0,y:jt+u[1]+.01+R*.06,z:.07+R*.017,rx:Math.PI/2+.28,shadow:!1}))}if(e.mane){let T=[16748482,16765286,8380612,8373503,12033023];T.forEach((R,P)=>{let F=-.5+P*.5;h.add(z(U.ball(.075,.075,.075,14),O.plush(R),{x:-.03+P%2*.06,y:jt+Math.cos(F)*u[1]*.98,z:-Math.sin(F)*u[2]*.98-.02}))}),h.add(z(U.ball(.06,.085,.06,14),O.plush(T[0]),{x:-.07,y:jt+u[1]*.9,z:.15,rz:.5}),z(U.ball(.055,.09,.055,14),O.plush(T[3]),{x:-.27,y:jt+.02,z:-.08}),z(U.ball(.05,.08,.05,14),O.plush(T[4]),{x:-.26,y:jt-.12,z:-.1}))}let[b,w]=e.acc,E=O.felt(w),C=.345;if(b==="scarf")a.add(z(U.torus(.18,.062,24,10),E,{y:C,rx:Math.PI/2,sy:1,sz:.7})),a.add(z(U.ball(.05,.12,.028),E,{x:-.1,y:C-.13,z:.19,rz:.25}));else if(b==="bow"||b==="bowtie"){for(let T of[-1,1])a.add(z(U.ball(.075,.052,.03),E,{x:T*.078,y:C-.01,z:.215,rz:T*.25}));a.add(z(U.ball(.03,.034,.03),O.felt(hc(w,-.15).getHex()),{y:C-.01,z:.23}))}else b==="bandana"?(a.add(z(U.torus(.185,.035,24,8),E,{y:C,rx:Math.PI/2,sz:.7})),a.add(z(U.cone(.11,.15,3),E,{y:C-.09,z:.2,rx:Math.PI,ry:Math.PI/6,sz:.3}))):b==="bib"?(a.add(z(U.ball(.135,.125,.03),O.felt(16052456),{y:C-.12,z:.2,rx:-.25})),a.add(z(U.ball(.118,.108,.03),E,{y:C-.12,z:.21,rx:-.25,shadow:!1})),a.add(z(U.torus(.185,.022,24,8),O.felt(16052456),{y:C,rx:Math.PI/2,sz:.7}))):b==="collar"&&(a.add(z(U.torus(.19,.024,24,8),E,{y:C-.005,rx:Math.PI/2,sz:.74})),a.add(z(U.ball(.036,.036,.036),O.metal(16765786,.25),{y:C-.05,z:.19})));o.hop=new ci(0,150,9),o.squash=new ci(0,240,12),o.look={yaw:0,pitch:0,ty:0,tp:0},o.tilt=new ci(0,60,9),o.earLag=new ci(0,90,7),o.blink=te(1,4),o.eyeOpen=1,o.baseY=0,o.home=new D;let L=new D;return o.place=(T,R,P=1,F=0)=>{o.root.position.set(T,o.baseY,R),o.root.scale.setScalar(P),o.root.rotation.y=F,o.home.set(T,0,R),o.size=P},o.lookAt=T=>{if(!T){o.look.ty=0,o.look.tp=0;return}o.head.getWorldPosition(L);let R=T.x-L.x,P=T.y-(L.y+jt*t),F=T.z-L.z;o.look.ty=yt(Math.atan2(R,F),-.75,.75),o.look.tp=yt(-Math.atan2(P,Math.hypot(R,F)),-.45,.5)},o.setMood=T=>{o.mood=T},o.jump=(T=1)=>{o.hop.kick(3.3*T),o.squash.kick(-2.5*T)},o.poke=()=>{o.squash.kick(3),o.tilt.kick(te(-3,3))},o.popIn=(T=0)=>(o.root.visible=!0,o.rise=-1.25,dt(.55+T,(R,P)=>{let F=yt((P*(.55+T)-T)/.55);o.rise=-1.25*(1-st.outBack(F))},st.lin).then(()=>{o.rise=0,o.squash.kick(2)})),o.popOut=()=>dt(.4,T=>{o.rise=-1.25*T},st.inBack).then(()=>{o.root.visible=!1}),o.wave=(T=1.2,R=1)=>dt(T,(P,F)=>{let H=Math.sin(yt(F*5)*Math.PI/2)*yt((1-F)*5);R>0?(o.armR=H,o.waveR=H):(o.armL=H,o.waveL=H)},st.lin),o.cheer=(T=1.2)=>(o.jump(1),dt(T,(R,P)=>{let F=yt(P*6)*yt((1-P)*5);o.armL=o.armR=F,o.waveL=o.waveR=F*.5},st.lin)),o.nod=()=>dt(.6,(T,R)=>{o.nodHead=Math.sin(R*We*2)*.22*(1-R)},st.lin),o.no=()=>dt(.7,(T,R)=>{o.shakeHead=Math.sin(R*We*2.5)*.3*(1-R*.6)},st.lin).then(()=>{o.shakeHead=0}),o.eat=()=>dt(1.5,(T,R)=>{o.lean=Math.sin(yt(R*2.2)*Math.PI)*.32,o.mouth=R<.22?R/.22:R<.34?1-(R-.22)/.12:0,o.chew=R>.36?Math.sin(yt((1-R)*6)):0},st.lin).then(()=>{o.lean=0,o.mouth=0,o.chew=0}),o.rumble=()=>dt(.9,(T,R)=>{a.rotation.z=Math.sin(R*50)*.035*Math.sin(R*Math.PI)},st.lin).then(()=>{a.rotation.z=0}),o.speak=(T,R)=>{let P=!1,F=dt(R,(H,B)=>{if(P)return;let Q=Math.min(T.length-1,Math.floor(B*T.length));o.talk=T.length?T[Q]/9:.5+Math.sin(B*R*22)*.5},st.lin).then(()=>{o.talk=0});return F.cancel=()=>{P=!0,o.talk=0},F},o.onBeat=T=>{o.dance>0&&(o.beat=T,o.hop.kick(1.9),o.squash.kick(-1.2),o.tilt.kick((T%2?1:-1)*2.4))},o.update=(T,R)=>{if(!o.root.visible)return;o.t+=T;let P=o.t,F=Math.max(-.04,o.hop.update(T)),H=o.squash.update(T);o.root.position.y=o.baseY+(F+o.rise)*(o.size||1);let B=Math.sin(P*1.7)*.012;a.scale.set(t*(1-H*.05),t*(1+H*.07+B),t*(1-H*.05)),a.rotation.x=o.lean,o.look.yaw=ps(o.look.yaw,o.look.ty,6,T),o.look.pitch=ps(o.look.pitch,o.look.tp,6,T);let Q=o.mood==="hmm"?.26:o.mood==="sad"?-.1:0;h.rotation.y=o.look.yaw+Math.sin(P*.6)*.05+o.shakeHead,h.rotation.x=o.look.pitch+o.nodHead+(o.mood==="sad"?.2:0)+(o.mood==="hmm"?-.14:0)+o.talk*.05-o.lean*.3,h.rotation.z=o.tilt.update(T)*.05+Q+Math.sin(P*.47)*.035+(o.dance?Math.sin(P*6)*.05:0);let Z=o.mood==="happy"?.12:0,ee=(de,qe,Xt,et)=>{let pt=yt(Xt+Z);de.rotation.x=un(AS,-2.75,pt)+Math.sin(P*1.7+qe)*.02,de.rotation.z=qe*(.06+pt*.42)+(et?Math.sin(P*13)*.32*et*qe:0)},re=o.dance?o.beat%2===0?.85:.2:0,ve=o.dance?o.beat%2===0?.2:.85:0;e.penguin?(o.aL.rotation.set(0,0,-.18-yt(o.armL+re)*1.6-Math.sin(P*13)*.25*o.waveL),o.aR.rotation.set(0,0,.18+yt(o.armR+ve)*1.6+Math.sin(P*13)*.25*o.waveR)):(ee(o.aL,-1,Math.max(o.armL,re),o.waveL),ee(o.aR,1,Math.max(o.armR,ve),o.waveR),o.mood==="hmm"&&(o.aR.rotation.x=-2.2,o.aR.rotation.z=-.55));let Ne=o.earLag.update(T);o.earLag.to=-o.hop.v*.1;for(let de of o.ears)e.ears==="long"?(de.g.rotation.x=de.rx+Ne*.5+Math.sin(P*1.3+de.s)*.03+(o.mood==="sad"?.7:0),de.g.rotation.z=de.rz-de.s*Math.abs(Ne)*.2):e.ears==="hang"?de.g.rotation.z=de.rz+de.s*(Math.abs(Ne)*.5+Math.sin(P*2+de.s)*.03):e.ears==="big"?de.g.rotation.y=de.ry-de.s*(Math.sin(P*2.2)*.12+Math.abs(Ne)*.3+(o.mood==="happy"?Math.sin(P*9)*.2:0)):de.g.rotation.z=de.rz+Math.sin(P*1.1+de.s*2)*.02-de.s*Ne*.1;o.tail&&(o.tail.rotation.z=-.75+Math.sin(P*(o.mood==="happy"||o.dance?9:2))*.14),o.trunk&&(o.trunk.rotation.x=Math.sin(P*1.4)*.04-o.mouth*.5-(o.mood==="happy"?.35+Math.sin(P*8)*.08:0)),o.blink-=T,o.blink<0&&(o.blink=te(1.8,4.6));let K=o.blink<.11?1:0,_e=o.mood==="happy"||o.chew>0;o.eyeOpen=ps(o.eyeOpen,K?.08:o.mood==="sad"?.72:o.mood==="wow"?1.18:1,30,T);for(let de=0;de<2;de++)o.eyes[de].visible=!_e,o.arcs[de].visible=_e,o.eyes[de].scale.set(o.mood==="wow"?1.12:1,o.eyeOpen,1);let He=o.chew>0?(Math.sin(P*17)*.5+.5)*.5*o.chew:0,Je=Math.max(o.mouth,o.talk*.95,He,o.mood==="wow"?.55:0,o.mood==="hmm"?.22:0);o.open.visible=Je>.06,o.smile.visible=!o.open.visible&&o.mood!=="sad",o.open.visible&&o.open.scale.set(o.mood==="hmm"||o.mood==="wow"?.7:1-Je*.15,Math.max(.05,Je),1),o.smile.visible&&(o.smile.scale.x=_e?1.25:1)},o.mouthPos=(T=new D)=>o.open.getWorldPosition(T),o.headPos=(T=new D)=>(o.head.getWorldPosition(T),T.y+=jt*t*(o.size||1),T),o.topPos=(T=new D)=>(o.head.getWorldPosition(T),T.y+=(jt+u[1]+.1)*t*(o.size||1),T),o.reset=()=>{o.mood="idle",o.mouth=o.talk=o.armL=o.armR=o.waveL=o.waveR=o.dance=o.chew=o.lean=o.shakeHead=o.nodHead=o.rise=0,o.hop.set(0),o.squash.set(0),o.lookAt(null)},o.root.traverse(T=>{T.isMesh&&T.castShadow===void 0&&(T.castShadow=!0)}),o}function vc(n){let e=new gt;if(n==="chef"){let t=O.plush(15986662);e.add(z(U.cyl(.125,.12,.09,24),t,{y:.045}));for(let[i,s,r]of[[0,0,.1],[-.085,.02,.08],[.085,.02,.08],[0,.075,.075],[0,-.075,.08]])e.add(z(U.ball(r,r*.85,r,16),t,{x:i,y:.14+(i===0&&s===0?.03:0),z:s}))}else if(n==="party"){e.add(z(U.cone(.1,.24,24),O.gloss(16735631,{rough:.4}),{y:.12}));for(let t=0;t<3;t++)e.add(z(U.torus(.078-t*.026,.011,20,6),O.gloss(16769126,{rough:.4}),{y:.045+t*.065,rx:Math.PI/2,shadow:!1}));e.add(z(U.ball(.035),O.plush(8378623),{y:.25}))}else if(n==="crown"){let t=O.gloss(16763196,{rough:.3,coat:.6});e.add(z(U.cyl(.12,.115,.06,24,!0),t,{y:.03}));for(let i=0;i<6;i++){let s=i/6*We;e.add(z(U.cone(.03,.08,4),t,{x:Math.cos(s)*.115,y:.095,z:Math.sin(s)*.115})),e.add(z(U.ball(.016),O.gloss([16735610,6080767,8119163][i%3],{rough:.15}),{x:Math.cos(s)*.121,y:.035,z:Math.sin(s)*.121,shadow:!1}))}}else if(n==="flower"){for(let t=0;t<7;t++){let i=t/7*We;e.add(z(U.ball(.05,.016,.032,12),O.felt(16748482),{x:Math.cos(i)*.06,y:.05,z:Math.sin(i)*.06,ry:-i}))}e.add(z(U.ball(.04,.03,.04,14),O.plush(16765503),{y:.055}),z(U.cyl(.012,.012,.05,8),O.matte(5226314),{y:.02}))}else if(n==="propeller"){e.add(z(U.ball(.135,.08,.135,24),O.gloss(5214192,{rough:.4}),{y:.02}),z(U.cyl(.01,.01,.07,8),O.metal(),{y:.12}));let t=new gt;t.position.y=.155,t.name="spin";for(let i of[0,1])t.add(z(U.ball(.09,.008,.03,12),O.gloss(i?16735610:16765503,{rough:.3}),{x:i?.08:-.08}));e.add(t,z(U.ball(.02),O.gloss(16735610),{y:.16}))}else if(n==="wizard"){e.add(z(U.cyl(.19,.19,.012,28),O.felt(5980100),{y:.006}),z(U.cone(.115,.3,24),O.felt(5980100),{y:.15,rz:.12}));for(let[t,i,s]of[[.06,.09,.08],[-.05,.16,.07],[.02,.22,.05]])e.add(z(U.ball(.016),O.glow(16770688,2.2),{x:t,y:i,z:s,shadow:!1}))}else if(n==="bunny"){e.add(z(U.torus(.12,.014,20,6,Math.PI),O.felt(16748482),{y:-.04,rz:0}));for(let t of[-1,1])e.add(z(U.capsule(.04,.2,10),O.plush(15986662),{x:t*.07,y:.2,rz:-t*.18}),z(U.capsule(.02,.15,8),O.felt(16757702),{x:t*.07,y:.2,z:.028,rz:-t*.18,shadow:!1}))}else if(n==="star"){e.add(z(U.torus(.12,.012,20,6,Math.PI),O.metal(16765786,.3),{y:-.04}));for(let t of[-1,1])e.add(z(U.cyl(.004,.004,.14,6),O.metal(14673646,.4),{x:t*.07,y:.13,rz:-t*.2})),e.add(z(new Nl(.045),O.glow(16769126,2.4),{x:t*.085,y:.22,shadow:!1}))}return e}var h1=24,u1=15,Hr=10,l1="#07111f";function c1(n,e,t,i,s){n.fillStyle=l1,n.fillRect(0,0,h1*Hr,u1*Hr);let r=(m,g,_="#8df9ff")=>{n.fillStyle=_,n.fillRect(m*Hr+1,g*Hr+1,Hr-2,Hr-2)},o=(m,g,_,v,y)=>{for(let S=0;S<_;S++)for(let M=0;M<v;M++)r(m+S,g+M,y)},a=(m,g)=>{for(let[_,v]of m)r(_,v,g)},l=5,c=16,h="#ff86b4",u="#f2ffff",f=()=>{for(let m of[l,c])o(m,3,3,5),r(m,3,u)},d=()=>{for(let m of[l,c])o(m,6,3,1)},p=()=>{for(let m of[l-1,c-1])a([[m,6],[m+1,5],[m+2,4],[m+3,5],[m+4,6]])},x=m=>a([[1,0],[3,0],[0,1],[1,1],[2,1],[3,1],[4,1],[0,2],[1,2],[2,2],[3,2],[4,2],[1,3],[2,3],[3,3],[2,4]].map(([g,_])=>[m+g,3+_]),h);if(i&&e!=="love")d();else if(e==="happy")p();else if(e==="love")x(l-1),x(c-1);else if(e==="wow")for(let m of[l-1,c-1])o(m,2,5,6),o(m+1,3,3,4,l1),o(m+2,4,1,2);else if(e==="oops")a([[5,3],[6,4],[7,5],[6,6],[5,7],[18,3],[17,4],[16,5],[17,6],[18,7]]);else if(e==="wink")o(l,3,3,5),r(l,3,u),o(c-1,6,5,1);else if(e==="think")for(let m of[l+1,c+1])o(m,2,3,4),r(m+2,2,u);else e==="sleep"?d():f();if(t>.08){let m=Math.max(1,Math.round(t*4));o(10,10,4,m),m>1&&o(11,11,2,m-1,h)}else if(e==="wow")o(11,10,2,3);else if(e==="oops")a([[8,11],[9,10],[10,11],[11,10],[12,11],[13,10],[14,11],[15,10]]);else if(e==="think"){let m=1+Math.floor(s*3)%3;for(let g=0;g<m;g++)r(10+g*2,11)}else e==="sleep"?o(11,10,2,2):(r(9,10),r(14,10),o(10,11,4,1));(e==="happy"||e==="love")&&(o(2,9,2,1,h),o(20,9,2,1,h))}var RS=.733;function f1(n="chef"){let e={root:new gt,t:0,ph:0,lit:0,expr:"idle",mouth:0,talk:0,armL:0,armR:0,waveL:0,waveR:0,heat:0,dance:0,beat:0,pointing:0,glow:new ye(6740479),hat:null,nodHead:0,shakeHead:0,spinY:0};e.root.name="bobo";let t=new tn({color:16760366,roughness:.32,clearcoat:1,clearcoatRoughness:.08,metalness:.15}),i=O.gloss(16774108,{rough:.35}),s=O.gloss(1843763,{rough:.3}),r=e.body=new gt;e.root.add(r),e.ringMat=new Zt({color:6740479,transparent:!0,opacity:.9}),r.add(z(U.torus(.085,.016,24,8),e.ringMat,{y:.045,rx:Math.PI/2,shadow:!1})),r.add(z(U.lathe([[0,.05],[.09,.055],[.15,.11],[.175,.2],[.165,.3],[.12,.365],[0,.38]],32),t,{receive:!0})),r.add(z(U.ball(.105,.095,.03,20),i,{y:.215,z:.145,shadow:!1})),e.chestMat=new Zt({color:6740479}),e.chest=z(U.ball(.035,.035,.014,16),e.chestMat,{y:.225,z:.168,shadow:!1}),r.add(e.chest);for(let[h,u]of[-.045,0,.045].entries())r.add(z(U.ball(.011,.011,.006,8),O.gloss([16735610,16765503,8119163][h],{rough:.2}),{x:u,y:.16,z:.166,shadow:!1}));let o=e.head=new gt;o.position.set(0,.385,0),r.add(o),o.add(z(new pn(.38,.27,.27,5,.095),t,{y:.145,receive:!0})),o.add(z(U.cyl(.05,.05,.02,20),s,{y:0,shadow:!1}));let a=document.createElement("canvas");a.width=h1*Hr,a.height=u1*Hr,e.g2d=a.getContext("2d"),e.faceTex=new Mr(a),e.faceTex.colorSpace=xn,e.faceTex.magFilter=Mn,o.add(z(new pn(.31,.2,.03,3,.04),s,{y:.145,z:.128,shadow:!1})),o.add(z(new oi(.272,.17),new Zt({map:e.faceTex,color:new ye(1.7,1.7,1.7)}),{y:.145,z:.1445,shadow:!1})),o.add(z(new oi(.29,.185),O.glass(16777215,.1),{y:.145,z:.1465,shadow:!1}));for(let h of[-1,1])o.add(z(U.cyl(.055,.055,.035,20),i,{x:h*.2,y:.14,rz:Math.PI/2})),o.add(z(U.ball(.02),O.metal(14673646,.3),{x:h*.222,y:.14,shadow:!1}));e.ant=new gt,e.ant.position.set(.11,.27,-.02),o.add(e.ant),e.ant.add(z(U.cyl(.006,.008,.13,8),O.metal(14673646,.3),{y:.065})),e.bulbMat=new Zt({color:6740479}),e.ant.add(z(U.ball(.03),e.bulbMat,{y:.145,shadow:!1})),e.hatMount=new gt,e.hatMount.position.set(-.03,.28,0),e.hatMount.rotation.z=.1,o.add(e.hatMount);let l=h=>{let u=new gt;u.position.set(h*.17,.3,.01),u.add(z(U.ball(.04),s,{shadow:!1}),z(U.capsule(.032,.13,10),t,{y:-.105}),z(U.ball(.05,.05,.05,16),i,{y:-.215}));let f=new gt;return f.position.y=-.215,u.add(f),u.userData.hand=f,r.add(u),u};e.aL=l(-1),e.aR=l(1),e.handMatGlow=new Zt({color:0,transparent:!0,opacity:0,depthWrite:!1});for(let h of[e.aL,e.aR])h.add(z(U.ball(.062),e.handMatGlow,{y:-.215,shadow:!1}));e.hover=new ci(0,120,8),e.squash=new ci(0,240,12),e.antS=new ci(0,70,4),e.lean=new ci(0,80,10),e.look={yaw:0,pitch:0,ty:0,tp:0},e.blink=2,e.faceKey="",e.yaw=0,e.tyaw=0,e.home=new D;let c=new D;return e.setHat=h=>{e.hatMount.clear(),e.hatId=h,h&&h!=="none"?(e.hat=vc(h),e.hatMount.add(e.hat)):e.hat=null},e.place=(h,u,f=0)=>{e.root.position.set(h,0,u),e.home.set(h,0,u),e.yaw=e.tyaw=e.baseYaw=f},e.face=h=>{e.expr=h},e.lookAt=h=>{if(!h){e.look.ty=0,e.look.tp=0,e.tyaw=e.baseYaw||0;return}e.root.getWorldPosition(c);let u=h.x-c.x,f=h.z-c.z,d=h.y-(c.y+.55),p=Math.atan2(u,f);e.tyaw=yt(p,-1.3,1.6),e.look.ty=yt(p-e.tyaw,-.6,.6),e.look.tp=yt(-Math.atan2(d,Math.hypot(u,f)),-.4,.45)},e.jump=(h=1)=>{e.hover.kick(2.6*h),e.squash.kick(-2.2*h),e.antS.kick(6*h)},e.wave=(h=1.2)=>dt(h,(u,f)=>{let d=yt(f*5)*yt((1-f)*5);e.armR=d,e.waveR=d},st.lin),e.cheer=(h=1.2)=>(e.jump(1),dt(h,(u,f)=>{let d=yt(f*6)*yt((1-f)*5);e.armL=e.armR=d,e.waveL=e.waveR=d*.6},st.lin)),e.nod=()=>dt(.6,(h,u)=>{e.nodHead=Math.sin(u*We*2)*.2*(1-u)},st.lin),e.no=()=>dt(.7,(h,u)=>{e.shakeHead=Math.sin(u*We*2.5)*.35*(1-u*.6)},st.lin).then(()=>{e.shakeHead=0}),e.spin=()=>dt(.7,h=>{e.spinY=h*We},st.io3).then(()=>{e.spinY=0}),e.moveTo=(h,u,f=.6)=>{let d=e.root.position.x,p=e.root.position.z;return e.lean.kick((h-d)*4),dt(f,x=>{e.root.position.x=un(d,h,x),e.root.position.z=un(p,u,x)},st.io3)},e.speak=(h,u)=>{let f=!1,d=dt(u,(p,x)=>{if(f)return;let m=Math.min(h.length-1,Math.floor(x*h.length));e.talk=h.length?h[m]/9:.5+Math.sin(x*u*22)*.5},st.lin).then(()=>{e.talk=0});return d.cancel=()=>{f=!0,e.talk=0},d},e.onBeat=h=>{e.dance>0&&(e.beat=h,e.hover.kick(1.7),e.squash.kick(-1),e.antS.kick(h%2?4:-4))},e.hold=h=>{e.held=h,e.aR.userData.hand.add(h),h.position.set(0,-.07,.02),h.rotation.set(Math.PI,0,0)},e.release=()=>{let h=e.held;return e.held=null,h},e.update=(h,u)=>{e.t+=h;let f=e.t,d=e.hover.update(h),p=e.squash.update(h);e.root.position.y=.03+Math.sin(f*2.3)*.012+Math.max(-.02,d)+(e.dance?Math.abs(Math.sin(f*6))*.02:0),r.scale.set(1-p*.05,1+p*.07,1-p*.05),e.yaw=ps(e.yaw,e.tyaw,6,h),e.root.rotation.y=e.yaw+e.spinY+(e.dance?Math.sin(f*3)*.35:0),r.rotation.z=e.lean.update(h)*-.06+(e.dance?Math.sin(f*6)*.08:0),e.look.yaw=ps(e.look.yaw,e.look.ty,7,h),e.look.pitch=ps(e.look.pitch,e.look.tp,7,h),o.rotation.y=e.look.yaw+Math.sin(f*.7)*.04+e.shakeHead,o.rotation.x=e.look.pitch+e.nodHead+e.talk*.04,o.rotation.z=Math.sin(f*.9)*.025+(e.dance?Math.sin(f*6+1)*.1:0),e.ant.rotation.z=e.antS.update(h)*.08+Math.sin(f*2.9)*.05;let x=e.dance?e.beat%2?.9:.15:0,m=e.dance?e.beat%2?.15:.9:0,g=(E,C,L,T,R)=>{let P=yt(L);E.rotation.z=C*(.22+P*2.5)+(T?Math.sin(f*14)*.3*T*C:0),E.rotation.x=-R*1.35+Math.sin(f*2+C)*.03},_=Math.max(e.heat,e.pointing);g(e.aL,-1,Math.max(e.armL,x)*(1-e.heat),e.waveL,e.heat),g(e.aR,1,Math.max(e.armR,m,e.held?.92:0)*(1-_),e.waveR,_),e.ph+=h*(2.6+e.heat*1.6);let v=.93+Math.sin(e.ph)*(.07-e.heat*.03);e.lit=ps(e.lit,Math.min(1,e.talk*1.5),4,h),e.glow.setRGB(un(.4,1,e.heat),un(.85,.55,e.heat),un(1,.15,e.heat)),e.dance&&e.glow.setHSL(f*.22%1,.9,.62),e.glow.multiplyScalar(RS/(e.glow.r*.299+e.glow.g*.587+e.glow.b*.114)),e.bulbMat.color.copy(e.glow).multiplyScalar(2.2*v+e.lit*.5),e.chestMat.color.copy(e.glow).multiplyScalar(1.95*(.5+.5*v)),e.ringMat.color.copy(e.glow).multiplyScalar(1.95),e.handMatGlow.opacity=e.heat*(.42+v*.18),e.handMatGlow.color.setRGB(3.3,1.25,.28),e.hat&&e.hatId==="propeller"&&(e.hat.getObjectByName("spin").rotation.y+=h*(6+e.dance*14+Math.abs(d)*40)),e.blink-=h,e.blink<0&&(e.blink=te(2,5));let y=e.blink<.12,S=Math.max(e.mouth,e.talk),M=Math.round(S*4),b=e.expr==="think"?Math.floor(f*3)%3:0,w=`${e.expr}|${M}|${y?1:0}|${b}`;w!==e.faceKey&&(e.faceKey=w,c1(e.g2d,e.expr,M/4,y,f),e.faceTex.needsUpdate=!0)},e.chestPos=(h=new D)=>e.chest.getWorldPosition(h),e.handPos=(h=new D)=>e.aR.userData.hand.getWorldPosition(h),e.headPos=(h=new D)=>(e.head.getWorldPosition(h),h.y+=.16,h),e.topPos=(h=new D)=>(e.head.getWorldPosition(h),h.y+=.5,h),e.reset=()=>{e.expr="idle",e.mouth=e.talk=e.armL=e.armR=e.waveL=e.waveR=e.heat=e.dance=e.pointing=e.nodHead=e.shakeHead=e.spinY=0,e.lookAt(null)},e.setHat(n),c1(e.g2d,"idle",0,!1,0),e}var Tf=.362,_c=.275,Kp=.3;function Ha(n=15026239){let e={group:new gt,heat:0,spin:0,angle:0,bits:[],bubbles:[],t:0,stirring:0,level:1};e.group.name="pot",e.body=new gt,e.group.add(e.body),e.enamel=new tn({color:n,roughness:.3,clearcoat:1,clearcoatRoughness:.1});let t=O.gloss(16774108,{rough:.4,coat:.6,coatRough:.2}),i=U.lathe([[0,.005],[.2,.005],[.265,.02],[.31,.07],[.335,.17],[.338,.28],[.345,.335],[.356,.352],[.356,.362],[.345,.37]],48),s=U.lathe([[.345,.37],[.328,.362],[.322,.33],[.318,.2],[.3,.09],[.25,.045],[0,.04]],48);e.body.add(z(i,e.enamel,{receive:!0}),z(s,t,{shadow:!1,receive:!0})),e.body.add(z(U.torus(.351,.012,48,8),O.gloss(16774108,{rough:.35}),{y:.366,rx:Math.PI/2,shadow:!1}));for(let l of[-1,1])e.body.add(z(U.torus(.075,.02,20,10,Math.PI),e.enamel,{x:l*.345,y:.27,rz:-l*Math.PI/2,ry:0}));let r=cf(128,128,(l,c,h)=>{l.fillStyle="#808080",l.fillRect(0,0,c,h);for(let u=0;u<26;u++){let f=Math.random()*c,d=Math.random()*h,p=8+Math.random()*22;for(let[x,m]of[[0,0],[c,0],[-c,0],[0,h],[0,-h]]){let g=l.createRadialGradient(f+x,d+m,0,f+x,d+m,p),_=Math.random()<.5?255:0;g.addColorStop(0,`rgba(${_},${_},${_},.5)`),g.addColorStop(1,`rgba(${_},${_},${_},0)`),l.fillStyle=g,l.fillRect(f+x-p,d+m-p,p*2,p*2)}}},2.2);r.repeat.set(1.6,1.6),e.soupMat=new tn({color:10475762,roughness:.16,clearcoat:1,clearcoatRoughness:.06,normalMap:r,normalScale:new ae(.25,.25)}),e.soup=z(U.disc(Kp+.02,40),e.soupMat,{y:_c,rx:-Math.PI/2,shadow:!1,receive:!0}),e.body.add(e.soup),e.color=new ye(10475762),e.target=new ye(10475762),e.swirl=new gt,e.swirl.position.y=_c,e.body.add(e.swirl);for(let l=0;l<8;l++){let c=z(U.ball(.03,.03,.03,12),e.soupMat,{shadow:!1});c.visible=!1,e.swirl.add(c),e.bubbles.push({m:c,life:0,dur:1})}let o=O.matte(13211226,.55);e.spoon=Fe([z(U.capsule(.017,.52,10),o,{y:.33}),z(U.ball(.062,.022,.05,16),o,{y:.03})],{name:"spoon"}),e.body.add(e.spoon),e.spoonPos=new D,e.spoonTop=new D,e.lid=Fe([z(U.lathe([[0,.075],[.12,.068],[.25,.04],[.34,.008],[.362,0],[.34,-.006],[0,-.006]],48),e.enamel,{}),z(U.ball(.045,.035,.045),O.gloss(16774108,{rough:.35}),{y:.1}),z(U.cyl(.018,.024,.03,12),O.gloss(16774108,{rough:.35}),{y:.075})],{y:1.6,name:"lid"}),e.lid.visible=!1,e.group.add(e.lid),e.squash=new ci(0,260,11),e.tiltX=new ci(0,200,10),e.tiltZ=new ci(0,200,10),e.setColor=l=>{e.enamel.color.set(l)},e.setSoup=(l,c=!1)=>{e.target.set(l),c&&(e.color.set(l),e.soupMat.color.set(l))},e.mix=(l,c=.5)=>{e.target.lerp(new ye(l),c)},e.plop=(l=1)=>{e.squash.kick(-2.2*l),e.tiltX.kick(te(-1,1)*l),e.tiltZ.kick(te(-1,1)*l)},e.addBits=(l,c=3,h="chunk")=>{for(let u=0;u<c;u++){if(e.bits.length>=16){let _=e.bits.shift();e.swirl.remove(_.m)}let f=te(.028,.045),d=h==="leaf"?U.ball(.03,.006,.018,10):h==="cube"?U.box(.045,.03,.045):U.ball(f,f*.55,f*.8,12),p=z(d,O.skin(l,{rough:.45}),{shadow:!1}),x=te(We),m=te(.05,Kp-.06),g={m:p,a:x,d:m,bob:te(We),sink:-.07,spin:te(-1,1)};p.rotation.y=te(We),e.swirl.add(p),e.bits.push(g)}},e.clear=()=>{for(let l of e.bits)e.swirl.remove(l.m);e.bits.length=0,e.spin=0,e.heat=0,e.level=1,e.soup.visible=!0,e.swirl.visible=!0,e.setSoup(10475762,!0),e.restSpoon(),e.lid.visible=!1,e.spoon.visible=!0},e.restSpoon=()=>{e.stirring=0},e.stirTo=l=>{e.angle=l,e.stirring=1},e.push=l=>{e.spin=yt(e.spin+l,-9,9)},e.lidOn=()=>(e.lid.visible=!0,e.spoon.visible=!1,dt(.5,l=>{e.lid.position.y=1.7+(Tf+.006-1.7)*l,e.lid.rotation.z=(1-l)*.5},st.outBounce)),e.lidOff=()=>dt(.55,l=>{e.lid.position.set(l*.9,Tf+.006+Math.sin(l*Math.PI)*.9+l*.5,-l*.6),e.lid.rotation.z=-l*2.4,e.lid.rotation.x=-l*1.2,l>=1&&(e.lid.visible=!1)},st.out2).then(()=>{e.lid.position.set(0,1.6,0),e.lid.rotation.set(0,0,0)}),e.rattle=(l=1.1)=>dt(l,(c,h)=>{let u=Math.sin(h*Math.PI);e.body.rotation.z=Math.sin(h*60)*.05*u,e.body.position.y=Math.abs(Math.sin(h*44))*.03*u,e.lid.position.y=Tf+.006+Math.abs(Math.sin(h*52))*.05*u,e.lid.rotation.z=Math.sin(h*47)*.09*u},st.lin).then(()=>{e.body.position.y=0}),e.empty=()=>{e.soup.visible=!1,e.swirl.visible=!1};let a=new D;return e.mouth=(l=new D)=>e.group.localToWorld(l.set(0,Tf+.04,0)),e.surface=(l=new D,c=0,h=0)=>e.group.localToWorld(l.set(Math.cos(h)*c,_c+.01,Math.sin(h)*c)),e.update=(l,c)=>{e.t=c,e.color.lerp(e.target,1-Math.exp(-l*2.2)),e.soupMat.color.copy(e.color),e.spin*=Math.exp(-l*.9),e.swirl.rotation.y-=e.spin*l;let h=e.soupMat.normalMap;h.offset.x+=l*(.02+e.heat*.05),h.offset.y+=l*.013,h.rotation-=e.spin*l*.4,e.soupMat.normalScale.setScalar(.22+e.heat*.25+Math.min(.5,Math.abs(e.spin)*.08));let u=e.squash.update(l);e.body.scale.set(1-u*.05,1+u*.08,1-u*.05),e.body.rotation.x=e.tiltX.update(l)*.03,e.lid.visible||(e.body.rotation.z=e.tiltZ.update(l)*.03);for(let d of e.bits)d.sink=ps(d.sink,0,4,l),d.m.position.set(Math.cos(d.a)*d.d,d.sink+Math.sin(c*2.1+d.bob)*.006+.004,Math.sin(d.a)*d.d),d.m.rotation.y+=d.spin*l*(.3+Math.abs(e.spin)*.3);for(let d of e.bubbles)if(d.life>0){d.life-=l;let p=1-d.life/d.dur,x=Math.sin(Math.min(1,p*1.15)*Math.PI*.5);d.m.scale.setScalar(p>.92?.001:x*d.size),d.life<=0&&(d.m.visible=!1)}else if(e.heat>.15&&Math.random()<l*e.heat*7&&e.soup.visible){let p=te(We),x=Math.sqrt(Math.random())*(Kp-.04);d.m.position.set(Math.cos(p)*x,-.004,Math.sin(p)*x),d.size=te(.5,1.3),d.dur=d.life=te(.5,1.1),d.m.visible=!0,d.m.scale.setScalar(.001)}let f=e.spoon;if(e.stirring>0){let d=e.angle,p=.17;e.spoonPos.set(Math.cos(d)*p,_c-.03,Math.sin(d)*p),e.spoonTop.set(-Math.cos(d)*.1,1.05,-Math.sin(d)*.1+.25)}else e.spoonPos.set(.16,_c-.02,-.1),e.spoonTop.set(.62,.78,-.32);f.position.lerp(e.spoonPos,1-Math.exp(-l*16)),a.copy(e.spoonTop).sub(f.position).normalize(),d1.setFromUnitVectors(CS,a),f.quaternion.slerp(d1,1-Math.exp(-l*16))},e.clear(),e}var d1=new kn,CS=new D(0,1,0);var Lo=Math.PI*2,fi=Math.PI/2,Gr=15986662,m1=new D(0,1,0),PS=new D(0,0,1),mn=(n,e,t)=>new D(n,e,t),Va=(n,e,t)=>n+(e-n)*t,Cf=(n,e,t)=>{let i=Math.min(1,Math.max(0,(t-n)/(e-n)));return i*i*(3-2*i)},p1=new Map,Ds=(n,e)=>{let t=p1.get(n);return t||p1.set(n,t=e()),t};function Wa(n,e=28,t=Math.round(e*.7)){let i=new qt(1,e,t);i.deleteAttribute("uv"),i.deleteAttribute("normal"),i=Gx(i,1e-4);let s=i.attributes.position,r=new D;for(let o=0;o<s.count;o++)n(r.fromBufferAttribute(s,o)),s.setXYZ(o,r.x,r.y,r.z);return i.computeVertexNormals(),i}function bc(n){return(e,t,i,s=0)=>{let r=mn(e,t,i).normalize(),o=mn(0,1,0).cross(r);o.lengthSq()<1e-6&&o.set(1,0,0),o.normalize();let a=r.clone().cross(o),l=.002,c=n(r.clone()),h=n(r.clone().addScaledVector(o,l).normalize()),u=n(r.clone().addScaledVector(a,l).normalize()),f=h.sub(c).cross(u.sub(c)).normalize();return f.dot(r)<0&&f.negate(),[c.addScaledVector(f,s),f]}}function IS(n,e,t,i,s=0){let r=mn(Math.cos(t)*Math.sin(i),Math.sin(t),Math.cos(t)*Math.cos(i)),o=mn(r.x*e[0],r.y*e[1],r.z*e[2]),a=mn(o.x/(e[0]*e[0]),o.y/(e[1]*e[1]),o.z/(e[2]*e[2])).normalize();return[o.addScaledVector(a,s).add(mn(n[0],n[1],n[2])),a]}function Mc(n,[e,t]){return n.position.copy(e),n.quaternion.setFromUnitVectors(PS,t),n}function t0(n,e,t,i){return n.quaternion.setFromRotationMatrix(new _t().makeBasis(e,t,i)),n}function n0(n,e,t,{lift:i=.0012,seg:s=14,rings:r=2}={}){let o=mn(e[0],e[1],e[2]).normalize(),a=mn(0,1,0).cross(o);a.lengthSq()<1e-6&&a.set(1,0,0),a.normalize();let l=o.clone().cross(a),c=.002,h=bc(n),u=n(o.clone()),f=t*c/n(o.clone().addScaledVector(a,c).normalize()).distanceTo(u),d=t*c/n(o.clone().addScaledVector(l,c).normalize()).distanceTo(u),p=[],x=[],m=[],g=(v,y)=>{let S=o.clone().addScaledVector(a,Math.cos(y)*v*f).addScaledVector(l,Math.sin(y)*v*d),[M,b]=h(S.x,S.y,S.z,i);p.push(M.x,M.y,M.z),x.push(b.x,b.y,b.z)};g(0,0);for(let v=1;v<=r;v++)for(let y=0;y<s;y++)g(v/r,y/s*Lo);for(let v=0;v<s;v++)m.push(0,1+v,1+(v+1)%s);for(let v=1;v<r;v++)for(let y=0;y<s;y++){let S=1+(v-1)*s+y,M=1+(v-1)*s+(y+1)%s;m.push(S,S+s,M,M,S+s,M+s)}let _=new Mt;return _.setAttribute("position",new Oe(p,3)),_.setAttribute("normal",new Oe(x,3)),_.setIndex(m),_}function e0(n,e=16,t=1){let i=new qs(n.map(s=>new ae(s[0],s[1])));return Array.from({length:e+1},(s,r)=>{let o=i.getPoint(r/e*t);return[Math.max(0,o.x),o.y]})}function wc(n,e=28,t=3){let i=[];return n.forEach(([s,r,o=0],a)=>{if(!o||a===0||a===n.length-1){i.push([s,r]);return}let l=n[a-1],c=n[a+1],h=l[0]-s,u=l[1]-r,f=c[0]-s,d=c[1]-r,p=Math.hypot(h,u),x=Math.hypot(f,d),m=Math.min(o,p*.5,x*.5);h=s+h/p*m,u=r+u/p*m,f=s+f/x*m,d=r+d/x*m;for(let g=0;g<=t;g++){let _=g/t,v=1-_;i.push([v*v*h+2*v*_*s+_*_*f,v*v*u+2*v*_*r+_*_*d])}}),U.lathe(i,e)}function Rf(n,e,t=16,i=10){let s=typeof e=="function"?e:()=>e,r=n.computeFrenetFrames(t,!1),o=[],a=3,l=n.getPointAt(0),c=n.getPointAt(1),h=s(0),u=s(1);for(let v=a;v>=1;v--){let y=v/(a+.4)*fi;o.push([l.clone().addScaledVector(r.tangents[0],-Math.sin(y)*h),Math.cos(y)*h,0])}for(let v=0;v<=t;v++)o.push([n.getPointAt(v/t),s(v/t),v]);for(let v=1;v<=a;v++){let y=v/(a+.4)*fi;o.push([c.clone().addScaledVector(r.tangents[t],Math.sin(y)*u),Math.cos(y)*u,t])}let f=[],d=[],p=o.length;for(let[v,y,S]of o){let M=r.normals[S],b=r.binormals[S];for(let w=0;w<i;w++){let E=w/i*Lo,C=Math.cos(E)*y,L=Math.sin(E)*y;f.push(v.x+M.x*C+b.x*L,v.y+M.y*C+b.y*L,v.z+M.z*C+b.z*L)}}for(let v=0;v<p-1;v++)for(let y=0;y<i;y++){let S=v*i+y,M=v*i+(y+1)%i,b=S+i,w=M+i;d.push(S,M,b,M,w,b)}let x=l.clone().addScaledVector(r.tangents[0],-h),m=c.clone().addScaledVector(r.tangents[t],u),g=p*i;f.push(x.x,x.y,x.z,m.x,m.y,m.z);for(let v=0;v<i;v++)d.push(g,(v+1)%i,v),d.push(g+1,(p-1)*i+v,(p-1)*i+(v+1)%i);let _=new Mt;return _.setAttribute("position",new Oe(f,3)),_.setIndex(d),_.computeVertexNormals(),_}function i0(n){let e=new Gn,t=n.length;return n.forEach(([i,s,r=0],o)=>{if(!r){o?e.lineTo(i,s):e.moveTo(i,s);return}let a=n[(o+t-1)%t],l=n[(o+1)%t],c=a[0]-i,h=a[1]-s,u=l[0]-i,f=l[1]-s,d=Math.hypot(c,h),p=Math.hypot(u,f),x=Math.min(r,d*.5,p*.5);c=i+c/d*x,h=s+h/d*x,u=i+u/p*x,f=s+f/p*x,o?e.lineTo(c,h):e.moveTo(c,h),e.quadraticCurveTo(i,s,u,f)}),e.closePath(),e}function g1(n,e,t,i){return i0(Array.from({length:10},(s,r)=>{let o=fi+r*Math.PI/5,a=r%2?e:n;return[Math.cos(o)*a,Math.sin(o)*a,r%2?i:t]}))}function Xa(n,e,t,{steps:i=3,curve:s=6,thick:r=t,grow:o=!1,crease:a=.9}={}){let l=Math.max(1e-4,e-r*2),c=new ws(n,{depth:l,bevelEnabled:!0,bevelThickness:r,bevelSize:t,bevelOffset:o?0:-t,bevelSegments:i,curveSegments:s});return c.translate(0,0,-l/2),c.deleteAttribute("uv"),c.scale(100,100,100),c=mf(c,a),c.scale(.01,.01,.01),c}var s0=(n,e,t=10)=>Ds(`lens:${n}:${e}:${t}`,()=>new qt(1,t,4).scale(n,n,e)),r0=(n,e,t=8)=>Ds(`pill:${n}:${e}:${t}`,()=>new ao(n,e,3,t));function o0(n,{white:e=0,seg:t=14,glints:i=1}={}){let s=Fe([z(U.ball(n,n*1.08,n*.62,t),O.eye(),{shadow:!1}),z(U.ball(n*.3,n*.3,n*.16,8),O.glow(16777215,1.05),{x:-n*.3,y:n*.4,z:n*.5,shadow:!1})]);return i>1&&s.add(z(U.ball(n*.15,n*.15,n*.1,6),O.glow(16777215,.9),{x:n*.32,y:-n*.3,z:n*.54,shadow:!1})),e&&s.add(z(s0(e,e*.42,14),O.gloss(Gr,{rough:.3}),{z:-n*.3,shadow:!1})),s}var x1=()=>Ds("glass",()=>{let n=O.glass(16777215,.1).clone();return n.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace("#include <opaque_fragment>",`
      float decorRim = pow( 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 2.2 );
      outgoingLight = mix( outgoingLight, vec3( 0.78, 0.89, 1.0 ), decorRim * 0.6 );
      diffuseColor.a = mix( diffuseColor.a, 0.75, decorRim );
      #include <opaque_fragment>`)},n.customProgramCacheKey=()=>"decor-glass",n});function Af(n,e){let t=z(n,e,{shadow:!1});return t.userData.keep=!0,t}var LS=n=>()=>(n=n*16807%2147483647)/2147483647;function y1(n){let e=new Map,t=[],i=(r,o)=>{for(let a of r.children){if(a.userData.live||a.userData.keep){t.push([a,o]);continue}a.updateMatrix();let l=new _t().multiplyMatrices(o,a.matrix);if(!a.isMesh){i(a,l);continue}let c=`${a.material.uuid}|${a.castShadow}|${a.receiveShadow}`,h=e.get(c);h||e.set(c,h={mat:a.material,cast:a.castShadow,receive:a.receiveShadow,geos:[]}),h.geos.push(DS(a.geometry,l,a.material.vertexColors?a.userData.tint||NS:null))}};i(n,new _t),n.clear();for(let r of e.values()){let o=new Dt(r.geos.length>1?Hx(r.geos):r.geos[0],r.mat);o.castShadow=r.cast,o.receiveShadow=r.receive,n.add(o)}let s=new _t;for(let[r,o]of t){if(o.equals(s))n.add(r);else{let a=new gt;o.decompose(a.position,a.quaternion,a.scale),a.add(r),n.add(a)}r.userData.live&&y1(r)}return n}function DS(n,e,t){let i=new Mt,s=n.attributes.position.count;if(i.setAttribute("position",n.attributes.position.clone()),i.setAttribute("normal",n.attributes.normal.clone()),t){let o=new Float32Array(s*3);for(let a=0;a<s;a++)o.set([t.r,t.g,t.b],a*3);i.setAttribute("color",new Vt(o,3))}let r=n.index?Array.from(n.index.array):Array.from({length:s},(o,a)=>a);if(e.determinant()<0)for(let o=0;o<r.length;o+=3){let a=r[o];r[o]=r[o+2],r[o+2]=a}return i.setIndex(r),i.applyMatrix4(e)}function Hi(n,{turn:e=0,s:t=1,update:i}={}){let s=Fe([Fe(n,{ry:e,s:t})]);return y1(s),i&&(s.userData.update=i,i(0,0)),s}var Ga=n=>(n.userData.live=!0,n),NS=new ye(1,1,1),a0=(n,e)=>Ds("painted:"+n,()=>{let t=e().clone();return t.vertexColors=!0,t});function l0(n,e,t,i){let s=z(n,e,i);return s.userData.tint=new ye(t),s}function zS(){let n=O.gloss(16766498,{rough:.3}),e=O.gloss(16742932,{rough:.34}),t=o=>{let a=Cf(.3,1,-o.z);return o.set(o.x*.098*(1-a*.5),o.y*.09*(1-a*.48)+a*a*.072,o.z*.11-a*a*.004),o.y=Math.max(o.y,-.066)+.066,o},i=[0,.203,.046],s=[.071,.068,.071],r=Ga(Fe([z(Wa(t,28),n,{receive:!0}),z(U.ball(s[0],s[1],s[2],24),n,{y:i[1],z:i[2],receive:!0}),z(U.ball(.038,.014,.038,14),e,{y:i[1]-.012,z:i[2]+s[2]-.003,rx:-.16}),z(U.ball(.028,.0105,.027,12),e,{y:i[1]-.028,z:i[2]+s[2]-.012,rx:.26})]));for(let o of[-1,1])r.add(Mc(o0(.0155,{seg:12}),IS(i,s,.3,o*.7,-.003))),r.add(z(U.ball(.016,.036,.058,12),n,{x:o*.088,y:.094,z:-.012,rx:.4,rz:-o*.12,receive:!0}));return Hi([r],{turn:.93,s:.9,update:(o,a)=>{let l=Math.sin(a*1.9)*.04,c=Math.sin(a*1.3+1)*.02,h=Math.cos(a*3.8)*.016;r.rotation.set(c,0,l),r.scale.set(1+h,1-h*1.5,1+h),r.position.y=Math.abs(l)*.068+Math.abs(c)*.076}})}function FS(){let n=O.gloss(14250044,{rough:.6,coat:.25,coatRough:.4}),e=O.skin(4828504,{rough:.5}),t=O.skin(16738985,{rough:.45}),i=O.matte(Gr,.6),s=8,r=.2,o=u=>{let f=Math.sqrt(Math.max(0,1-u.y*u.y)),d=1+.095*Math.cos(Math.atan2(u.z,u.x)*s)*Math.pow(f,.7);return u.set(u.x*.088*d,u.y*.098+r,u.z*.088*d)},a=bc(o),l=Ds("spine",()=>new qt(.0095,8,5)),c=[z(wc([[0,0],[.066,0,.008],[.088,.096,.003],[.104,.096,.005],[.107,.128,.007],[.09,.128,.004],[.088,.114]],24,2),n,{receive:!0}),z(U.disc(.089,20),O.matte(5978660,.9),{y:.116,rx:-fi,shadow:!1}),z(Wa(o,40,16),e,{receive:!0})];for(let u=0;u<s;u++){let f=u/s*Lo;for(let d of u%2?[-.15,.38,.82]:[.1,.6])c.push(Mc(z(l,i,{shadow:!1}),a(Math.cos(f)*Math.cos(d),Math.sin(d),Math.sin(f)*Math.cos(d),.003)))}let h=r+.098;for(let u=0;u<6;u++){let f=u/6*Lo+.3;c.push(z(U.ball(.03,.0085,.018,8),t,{x:Math.cos(f)*.031,y:h+.009,z:Math.sin(f)*.031,ry:-f,rz:.42}))}return c.push(z(U.ball(.016,.0125,.016,10),O.gloss(16765503,{rough:.4}),{y:h+.012})),Hi(c,{turn:.2})}function US(){let n=O.gloss(Gr,{rough:.3}),e=O.gloss(15221306,{rough:.3}),t=O.gloss(16763196,{rough:.3}),i=[[.044,.063],[.058,.085],[.07,.13],[.076,.18],[.076,.215],[.071,.25],[.062,.285]],s=e0(i.slice(0,4),36).filter(l=>l[1]>.097&&l[1]<.126).map(l=>[l[0]+.0012,l[1]]),r=new Gn;r.moveTo(.04,.215),r.quadraticCurveTo(.108,.2,.13,.1),r.lineTo(.141,.02),r.quadraticCurveTo(.143,0,.127,0),r.lineTo(.113,0),r.quadraticCurveTo(.1,0,.099,.014),r.quadraticCurveTo(.094,.078,.04,.1),r.closePath();let o=Xa(r,.028,.008,{steps:2,curve:5}),a=[z(U.lathe([[0,.06],[.038,.06],...e0(i,12)],28),n,{receive:!0}),z(U.lathe([[.052,.281],...e0([[.0645,.281],[.0645,.29],[.057,.315],[.044,.345],[.029,.372],[.013,.392],[0,.398],[-.013,.392]],11,6/7)],28),e),z(U.lathe(s,28),e,{}),z(U.lathe([[0,.028],[.036,.028],[.041,.033],[.03,.066]],20),O.gloss(4869724,{rough:.4}),{}),z(U.torus(.03,.0085,20,6),t,{y:.2,z:.0715}),z(U.ball(.026,.026,.01,12),O.gloss(7128820,{rough:.12}),{y:.2,z:.0725,shadow:!1})];for(let l of[Math.PI,Math.PI/3,-Math.PI/3])a.push(z(o,e,{ry:l-fi}));return Hi(a)}function OS(){let n=O.gloss(12088378,{rough:.5,coat:.7,coatRough:.25}),e=O.matte(16052972,.9),t=O.matte(2334798,.7),i=.157,s=.108,r=.103,o=.124,a=i+r-.014,l=p=>Math.sqrt(Math.max(0,r*r-(p-i)*(p-i))),c=14,h=new ro(U.ball(.0068,.0068,.0068,6),O.glow(Gr,1),c);h.castShadow=!1,h.userData.keep=!0,h.boundingSphere=new hs(mn(0,i,0),s);let u=Array.from({length:c},(p,x)=>({a:x*2.4,f:.5+.45*(x*.618%1),v:.011+.008*(x*.37%1),p:x*.283%1,w:.4+x*.71%1*.5})),f=new _t,d=p=>{for(let x=0;x<c;x++){let m=u[x],g=(p*m.v/(a-o)+m.p)%1,_=Va(a,o,g),v=l(_)*.9*m.f,y=m.a+Math.sin(p*m.w+x)*.5+p*.06,S=Cf(0,.08,g);h.setMatrixAt(x,f.makeScale(S,S,S).setPosition(Math.cos(y)*v,_,Math.sin(y)*v))}h.instanceMatrix.needsUpdate=!0};return Hi([z(wc([[0,0],[.106,0,.008],[.112,.03,.012],[.09,.046,.008],[.086,.072,.006],[.07,.078]],28,2),n,{receive:!0}),z(U.torus(.0885,.0055,24,6),O.metal(14725200,.32),{y:.058,rx:fi,shadow:!1}),z(U.lathe([[0,.074],[l(.078),.078],[l(.092),.092],[l(.106),.106],[l(.118),.118],[.08,.124],[.05,.13],[.02,.134],[0,.135]],24),e,{receive:!0}),z(U.cyl(.012,.014,.03,10),n,{y:.143,receive:!0}),z(U.cone(.054,.06,20),t,{y:.172}),z(U.cone(.043,.054,20),t,{y:.2}),z(U.cone(.031,.046,20),t,{y:.225}),z(U.ball(.0085,.0085,.0085,10),O.glow(16766826,1.7),{y:.25,shadow:!1}),h,Af(new qt(s,28,14,0,Lo,0,2.5).translate(0,i,0),x1())],{update:(p,x)=>d(x)})}function BS(){let n=O.gloss(12295167,{rough:.25}),e=O.gloss(Gr,{rough:.3}),t=O.gloss(16748465,{rough:.3}),i=[0,.09,0],s=[.094,.082,.094],r=l=>l.set(l.x*s[0],l.y*s[1]+i[1],l.z*s[2]),o=new Ti([mn(.062,.068,0),mn(.108,.07,0),mn(.137,.1,0),mn(.153,.146,0)]),a=[z(U.ball(s[0],s[1],s[2],28),n,{y:i[1],receive:!0}),z(wc([[0,0],[.058,0,.005],[.062,.014,.005],[.05,.022]],20,2),n,{receive:!0}),z(U.lathe([[.04,.156],[.0545,.156],[.056,.161],[.047,.171],[.03,.179],[.012,.1835],[0,.184]],20),n,{receive:!0}),z(U.torus(.0535,.0042,20,6),e,{y:.158,rx:fi,shadow:!1}),z(U.ball(.0175,.0175,.0175,12),t,{y:.198}),z(Rf(o,l=>Va(.03,.0125,Math.pow(l,.8)),12,12),n,{receive:!0}),Mc(z(s0(.0085,.003),O.gloss(7493560,{rough:.4}),{shadow:!1}),[o.getPointAt(1).addScaledVector(o.getTangentAt(1),.0108),o.getTangentAt(1)]),z(U.torus(.044,.0125,16,8,Math.PI*1.16),n,{x:-.086,y:.094,rz:Math.PI*.42,receive:!0})];for(let l of[0,Math.PI])for(let[c,h]of[[.52,[0,.85,-.85]],[0,[.42,-.42]],[-.5,[0,.85,-.85]]])for(let u of h)a.push(z(n0(r,[Math.cos(c)*Math.sin(u+l),Math.sin(c),Math.cos(c)*Math.cos(u+l)],.0165,{seg:16}),e,{shadow:!1}));return Hi(a,{turn:.22})}function kS(){let r=(v,y,S,M)=>Array.from({length:M+1},(b,w)=>{let E=Va(Math.asin((y-.112)/v),Math.asin((S-.112)/v),w/M);return[Math.cos(E)*v,.112+Math.sin(E)*v]}),o=Ds("water",()=>new vi({color:3119856,emissive:1800408,emissiveIntensity:.35,roughness:.8,envMapIntensity:.3,side:Pn})),a=Ds("surface",()=>new tn({color:10936831,roughness:.1,transparent:!0,opacity:.55,depthWrite:!1,clearcoat:1,envMapIntensity:1.4})),l=O.gloss(16747039,{rough:.3}),c=O.gloss(16753978,{rough:.35}),h=O.gloss(4177754,{rough:.4}),u=v=>{let y=Cf(-.2,1,-v.z);return v.set(v.x*.024*(1-y*.55),v.y*.034*(1-y*.5),v.z*.046)},f=bc(u),d=Ga(Fe([z(U.ball(.005,.014,.032,8),c,{y:.013,z:-.02,rx:.6,shadow:!1}),z(U.ball(.005,.014,.032,8),c,{y:-.013,z:-.02,rx:-.6,shadow:!1})],{z:-.04})),p=Ga(Fe([z(Wa(u,16),l,{}),z(U.ball(.004,.017,.025,8),c,{y:.03,z:-.006,rx:.35,shadow:!1}),d]));for(let v of[-1,1])p.add(Mc(o0(.0072,{white:.0108,seg:10}),f(v*.8,.3,.62,8e-4))),p.add(z(U.ball(.014,.0045,.01,8),c,{x:v*.022,y:-.014,z:.008,rz:v*.6,ry:-v*.4,shadow:!1}));let x=Ga(Fe([],{y:.027}));for(let[v,y,S,M]of[[.1,.06,0,.012],[.074,-.3,1.2,.011],[.062,.32,2.6,.01]])x.add(Fe([z(U.ball(M,v/2,M*.5,8),h,{y:v/2,shadow:!1})],{rz:y,ry:S}));let m=[z(U.lathe([[0,.006],...r(.119,.006,.168,9)],24),o,{}),z(U.lathe([[0,.006],[.05,.006],[.071,.02],[.06,.027],[.032,.031],[0,.032]],20),O.matte(15783066,.85),{shadow:!1}),x,p,Af(U.disc(Math.sqrt(.119*.119-(.168-.112)*(.168-.112)),28).clone().rotateX(-fi).translate(0,.168,0),a),Af(U.lathe([[0,0],...r(.125,0,.2095,13)],28),x1()),Af(new yi(.0785,.0075,6,28).rotateX(fi).translate(0,.2095+.002,0),O.glass(15398655,.5))],g=[[.04,.033,.03,.017,15986662],[-.042,.033,.024,.016,16757642],[0,.035,.05,.015,13154047],[-.016,.034,-.044,.017,16757642],[.05,.03,-.02,.015,13154047]],_=a0("pebble",()=>O.gloss(16777215,{rough:.5,coat:.4}));for(let[v,y,S,M,b]of g)m.push(l0(U.ball(M,M*.62,M*.85,8),_,b,{x:v,y,z:S,ry:v*40,shadow:!1}));return Hi(m,{update:(v,y)=>{let S=y*.55+fi;p.position.set(Math.cos(S)*.052,.1+Math.sin(y*.8)*.008,Math.sin(S)*.046),p.rotation.y=-S+Math.sin(y*5)*.1,d.rotation.y=Math.sin(y*5-.8)*.55,x.rotation.z=Math.sin(y*1.1)*.07}})}function HS(){let n=O.gloss(16748472,{rough:.42,coat:.5,coatRough:.3}),e=O.matte(5223415,.65),t=Ds("cup",()=>{let d=[],p=[];for(let g=0;g<2;g++)for(let _=0;_<36;_++){let v=_/36*Lo,y=(g?.1:.068)*(_%2?.955:1.045);d.push(Math.cos(v)*y,g*.105,Math.sin(v)*y)}for(let g=0;g<36;g++){let _=g,v=(g+1)%36,y=_+36,S=v+36;p.push(_,y,v,v,y,S,72,_,v)}d.push(0,0,0);let x=new Mt;x.setAttribute("position",new Oe(d,3)),x.setIndex(p);let m=x.toNonIndexed();return m.computeVertexNormals(),m}),i=[],s=2.75;for(let f=0;f<=44;f++){let d=f/44,p=-fi+d*s*Lo,x=Va(.066,.005,d);i.push(mn(Math.cos(p)*x,.137+d*.098,Math.sin(p)*x))}let r=new Ti(i),o=f=>Va(.031,.0115,Math.pow(f,1.15)),a=[z(t,e,{receive:!0}),z(U.lathe([[0,.09],[.092,.09],[.108,.106],[.106,.12],[.09,.134],[.05,.142],[0,.144]],28),O.crumb(14195285),{receive:!0}),z(U.cone(.062,.115,16),n,{y:.19,receive:!0}),z(Rf(r,o,66,10),n,{receive:!0}),z(U.ball(.026,.025,.026,16),O.gloss(14689838,{rough:.15}),{y:.264}),z(U.torus(.018,.003,10,5,1.5),O.matte(5012011,.6),{x:-.018,y:.283,rz:.1,shadow:!1})],l=LS(7),c=r0(.0055,.013,6),h=a0("sugar",()=>O.gloss(16777215,{rough:.35})),u=[16769126,8378623,15986662,9429896,12033023];for(let f=0;f<14;f++){let d=.04+f/14*.8,p=r.getPointAt(d),x=mn(p.x,0,p.z).normalize(),m=.35+l()*.8,g=l()*Math.PI,_=x.clone().multiplyScalar(Math.cos(m)).addScaledVector(m1,Math.sin(m)),v=mn(-x.z,0,x.x),y=v.clone().multiplyScalar(Math.cos(g)).addScaledVector(_.clone().cross(v),Math.sin(g)),S=l0(c,h,u[f%u.length],{shadow:!1});S.position.copy(p).addScaledVector(_,o(d)+.0015),a.push(t0(S,y.clone().cross(_),y,_))}return Hi(a)}function GS(){let n=[15024188,16222764,16305982,5816159,4038632,9859293],e=.15,t=.0215,i=.024,s=.03,r=a0("wood",()=>O.matte(16777215,.7));return Hi(n.map((o,a)=>{let l=e-a*i,c=l-t,h=new Gn;return h.moveTo(-l,0),h.lineTo(-l,s),h.absarc(0,s,l,Math.PI,0,!0),h.lineTo(l,0),h.lineTo(c,0),h.lineTo(c,s),h.absarc(0,s,c,0,Math.PI,!1),h.lineTo(-c,0),h.closePath(),l0(Xa(h,.08,.004,{steps:2,curve:Math.round(5+7*l/e)}),r,o,{receive:!0})}),{turn:-.35})}function VS(){let n=O.gloss(15020847,{rough:.28}),e=O.gloss(Gr,{rough:.3}),t=O.matte(3026232,.7),i=wc([[0,-.022],[.047,-.022,.012],[.047,.022,.012],[0,.022]],20,2),s=[z(new pn(.27,.088,.15,4,.038),n,{y:.076,receive:!0}),z(Xa(i0([[-.092,.1],[.064,.1],[.03,.186,.02],[-.066,.186,.02]]),.12,.012,{steps:2}),O.gloss(9097983,{rough:.15}),{}),z(new pn(.114,.03,.127,2,.014),n,{x:-.018,y:.192,receive:!0}),z(U.box(.014,.08,.1245),n,{x:-.018,y:.14,receive:!0})];for(let r of[-.083,.083])for(let o of[-1,1])s.push(z(i,t,{x:r,y:.047,z:o*.07,rx:fi})),s.push(z(s0(.026,.009,14),e,{x:r,y:.047,z:o*.091}));for(let r of[-1,1])s.push(z(U.ball(.012,.017,.017,10),O.gloss(16771488,{rough:.15}),{x:.132,y:.088,z:r*.046,shadow:!1}));for(let r of[-.134,.134])s.push(z(r0(.011,.1),e,{x:r,y:.05,rx:fi}));return Hi(s,{turn:-2.5,s:.92})}function WS(){let e=O.lamp(6963720,16758058,1.28);e.roughness=.55,e.onBeforeCompile=o=>{o.vertexShader=o.vertexShader.replace("#include <common>",`#include <common>
varying float vDecorRim;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vDecorRim = 1.0 - abs( normal.z );`),o.fragmentShader=o.fragmentShader.replace("#include <common>",`#include <common>
varying float vDecorRim;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
totalEmissiveRadiance *= 1.0 + 1.3 * smoothstep( 0.12, 0.7, vDecorRim );`)},e.customProgramCacheKey=()=>"decor-lamp";let t=Ds("star",()=>Xa(g1(.1105,.039,.03,.032),.075,.024,{steps:4,curve:8,thick:.026,grow:!0}));t.computeBoundingBox();let i=.036-t.boundingBox.min.y-.014,s=O.matte(7025680,.6),r=[z(wc([[0,0],[.098,0,.012],[.102,.02,.012],[.086,.034,.01],[0,.037]],28),O.gloss(7315440,{rough:.3}),{receive:!0}),z(t,e,{y:i,shadow:!1}),z(U.torus(.019,.0042,14,6,Math.PI*.8),s,{y:i-.005,z:.0375,rz:Math.PI*1.1,shadow:!1})];for(let o of[-1,1])r.push(z(U.ball(.0115,.0135,.0065,12),O.eye(),{x:o*.033,y:i+.014,z:.0375,shadow:!1}));return Hi(r,{update:(o,a)=>{e.emissiveIntensity=1.28+Math.sin(a*1.4)*.14}})}function XS(){let n=O.skin(6078287,{rough:.5,coat:.4}),e=O.skin(14480032,{rough:.55,coat:.3}),t=O.gloss(16750648,{rough:.4}),i=O.matte(2777136,.6),s=x=>{let m=1-x.y*.16;return x.set(x.x*.09*m,x.y*.102,x.z*.094*m),x.y=Math.max(x.y,-.094)+.094,x},r=x=>{let m=Cf(-.1,1,x.z);return x.set(x.x*.08*(1-m*.12),x.y*.068*(1-m*(x.y>0?.3:.05)),x.z*(x.z>0?.1:.078))},o=bc(s),a=bc(r),l=Ds("plate",()=>Xa(i0([[-.024,-.008,.004],[.024,-.008,.004],[0,.04,.012]]),.016,.005,{steps:1,curve:4})),c=([x,m],g)=>{m.setX(0).normalize();let _=mn(0,m.z,-m.y),v=z(l,t,{s:g});return v.position.copy(x),t0(v,_,m,_.clone().cross(m))},h=Fe([z(Wa(r,22),n,{receive:!0})],{y:.252,z:.03,ry:.5});for(let x of[-1,1])h.add(Mc(o0(.02,{seg:12,glints:2}),a(x*.62,.42,.66,-.006))),h.add(z(n0(r,[x*.78,-.2,.6],.014,{seg:12}),O.matte(16748448,.7),{shadow:!1})),h.add(z(n0(r,[x*.17,.3,1],.0045,{seg:8,rings:1}),i,{shadow:!1}));let u=[];for(let x=-5;x<=5;x++){let m=x/5*1.05,g=-.36+.26*(x/5)*(x/5);u.push(a(Math.sin(m)*Math.cos(g),Math.sin(g),Math.cos(m)*Math.cos(g),-.001)[0])}h.add(z(Rf(new Ti(u),.0042,12,5),i,{shadow:!1})),h.add(c(a(0,1,-.2,-.004),.95),c(a(0,.55,-.84,-.004),1.05));let f=new Ti([mn(0,.075,-.04),mn(0,.05,-.1),mn(.03,.03,-.15),mn(.075,.018,-.168),mn(.112,.014,-.152)]),d=x=>Va(.052,.011,Math.pow(x,.8)),p=[z(Wa(s,20),n,{receive:!0}),z(U.ball(.066,.08,.07,14),e,{y:.088,z:.034,shadow:!1}),z(Rf(f,d,9,8),n,{receive:!0}),h,c(o(0,.5,-.87,-.004),1.2),c(o(0,.02,-1,-.004),1.3),c(o(0,-.45,-.9,-.004),1.1)];for(let x of[.42,.64]){let m=f.getPointAt(x),g=f.getTangentAt(x).negate(),_=m1.clone().addScaledVector(g,-g.y).normalize(),v=z(l,t,{s:x<.5?.85:.62});v.position.copy(m).addScaledVector(_,d(x)-.004),p.push(t0(v,g,_,g.clone().cross(_)))}for(let x of[-1,1])p.push(z(U.ball(.042,.05,.052,10),n,{x:x*.074,y:.058,z:.012,receive:!0})),p.push(z(U.ball(.036,.022,.05,12),n,{x:x*.058,y:.022,z:.062,receive:!0})),p.push(z(r0(.016,.028),n,{x:x*.058,y:.148,z:.08,rx:1.15,rz:-x*.25,receive:!0}));return Hi(p,{turn:-1.1,s:.93})}function qS(){let n=O.gloss(15284794,{rough:.15,coat:1,coatRough:.1}),e=.2,t=.03,s=Ga(Fe([z(Wa(o=>{let a=Math.max(0,-o.y),l=1-.3*a*a;return o.set(o.x*.086*l,o.y*(o.y<0?.125:.092)+.146,o.z*.086*l)},28),n,{}),z(U.cone(.013,.024,12),n,{y:.011}),z(U.torus(.0095,.004,12,6),n,{y:.002,rx:fi})],{y:e})),r=Ga(Fe([z(U.cyl(.004,.004,e,6),O.matte(Gr,.7),{y:e/2,shadow:!1}),s],{y:t}));return Hi([z(Xa(g1(.056,.026,.016,.018),t,.009,{steps:3,curve:5,grow:!0}),O.gloss(16757806,{rough:.5,coat:.3,coatRough:.4}),{y:t/2,rx:-fi,receive:!0}),z(U.ball(.008,.006,.008,10),O.matte(Gr,.7),{y:t+.001,shadow:!1}),r],{update:(o,a)=>{let l=Math.sin(a*.8)*.07+Math.sin(a*1.9+1)*.02,c=Math.sin(a*.6+2)*.04;r.rotation.set(c,0,l),s.rotation.set(-c*.5,0,-l*.5+Math.sin(a*1.3)*.03)}})}function YS(){let n=O.gloss(16740241,{rough:.4}),e=O.gloss(16765503,{rough:.35}),t=[z(new pn(.2,.15,.2,3,.02),n,{y:.075,receive:!0}),z(new pn(.216,.046,.216,3,.015),n,{y:.156}),z(U.box(.036,.18,.222),e,{y:.092}),z(U.box(.222,.18,.036),e,{y:.092}),z(U.ball(.017,.015,.017,12),e,{y:.19})];for(let i of[-1,1])t.push(z(U.torus(.026,.011,16,8),e,{x:i*.03,y:.202,rz:i*.5,ry:fi*.2*i}));return Hi(t,{turn:.5})}var $S=new Map(Object.entries({duck:zS,cactus:FS,rocket:US,snowglobe:OS,teapot:BS,fishbowl:kS,cupcake:HS,rainbow:GS,car:VS,starlamp:WS,dino:XS,balloon:qS}));function qa(n){let e=($S.get(n)||YS)();return e.name="decor-"+n,e.userData.decor=n,e}var Ze=null,Do=null,No=null,Za=null,If=null,Pf=null,$a=null,Ec=!0,c0=!0,v1=!1,h0=.34,ZS=.3,Tc=n=>440*Math.pow(2,(n-69)/12),gs=[0,2,4,5,7,9,11,12,14,16];function JS(n=1.5){let e=Math.floor(Ze.sampleRate*n),t=Ze.createBuffer(2,e,Ze.sampleRate);for(let i=0;i<2;i++){let s=t.getChannelData(i),r=0;for(let o=0;o<e;o++){let a=o/e,l=(Math.random()*2-1)*Math.pow(1-a,2.6);r+=(l-r)*(1-a*.82),s[o]=r*(o<400?o/400:1)}}return t}function jS(){try{if(!Ze){let n=window.AudioContext||window.webkitAudioContext;if(!n)return!1;Ze=new n({latencyHint:"interactive"});let e=Ze.createDynamicsCompressor();e.threshold.value=-14,e.ratio.value=3.5,e.attack.value=.004,e.release.value=.22,Do=Ze.createGain(),Do.gain.value=.95,Do.connect(e),e.connect(Ze.destination),No=Ze.createGain(),No.gain.value=.8,No.connect(Do),If=Ze.createGain(),If.gain.value=1.25,If.connect(Do),Za=Ze.createGain(),Za.gain.value=Ec?h0:0,Za.connect(Do);let t=Ze.createConvolver();t.buffer=JS(),Pf=Ze.createGain(),Pf.gain.value=.2,Pf.connect(t),t.connect(Do),No.connect(Pf);try{navigator.audioSession&&(navigator.audioSession.type="playback")}catch{}}return Ze.state!=="running"&&!v1&&Ze.resume().catch(()=>{}),Qe.want&&Qe.play(Qe.want),!0}catch{return Ze=null,!1}}function _1(n,e,t,i,s){n.gain.setValueAtTime(1e-4,e),n.gain.linearRampToValueAtTime(i,e+t),n.gain.exponentialRampToValueAtTime(1e-4,e+t+s)}function QS(n,e,t,i,s){let r=Ze.createOscillator();return r.type=n,r.frequency.setValueAtTime(e,t),s&&r.frequency.exponentialRampToValueAtTime(s,i),r.start(t),r.stop(i+.05),r}function Yt({f:n,to:e=0,t=0,d:i=.2,v:s=.2,type:r="sine",a:o=.004,bus:a=No}){if(!Ze)return;let l=Ze.currentTime+t,c=Ze.createGain();_1(c,l,o,s,i),QS(r,n,l,l+o+i,e).connect(c),c.connect(a)}function yn({t:n=0,d:e=.1,v:t=.1,type:i="bandpass",fc:s=2e3,to:r=0,q:o=1,a=.003}){if(!Ze)return;if(!$a){$a=Ze.createBuffer(1,Ze.sampleRate,Ze.sampleRate);let f=$a.getChannelData(0);for(let d=0;d<f.length;d++)f[d]=Math.random()*2-1}let l=Ze.currentTime+n,c=Ze.createBufferSource(),h=Ze.createBiquadFilter(),u=Ze.createGain();return c.buffer=$a,c.loop=!0,h.type=i,h.Q.value=o,h.frequency.setValueAtTime(s,l),r&&h.frequency.exponentialRampToValueAtTime(r,l+e),_1(u,l,a,t,e),c.connect(h),h.connect(u),u.connect(No),c.start(l,Math.random()*.9),c.stop(l+e+a+.05),u}function or(n,e=0,t=.3){let i=Tc(n);Yt({f:i,t:e,d:.42,v:t}),Yt({f:i*4,t:e,d:.07,v:t*.35}),Yt({f:i*2,t:e,d:.16,v:t*.18,type:"triangle"})}function Xn(n,e=0,t=.16,i=1.1){let s=Tc(n);Yt({f:s,t:e,d:i,v:t}),Yt({f:s*2.76,t:e,d:i*.45,v:t*.35}),Yt({f:s*5.4,t:e,d:i*.18,v:t*.16})}var Ya=(n,e,t=Xn,i=.16,s=0)=>n.forEach((r,o)=>{r!=null&&t(r,s+o*e,i)}),Sc=null,pe={unlock:jS,get ready(){return!!Ze},get time(){return Ze?Ze.currentTime:0},fx:{tap(){Yt({f:1250,to:820,d:.05,v:.2,type:"triangle"}),yn({d:.025,v:.1,fc:3200,q:2})},pop(){Yt({f:380,to:1300,d:.09,v:.3})},plop(){Yt({f:620,to:140,d:.2,v:.34}),yn({d:.16,v:.12,type:"lowpass",fc:1500}),yn({t:.05,d:.25,v:.05,fc:4200,q:.8})},splash(){yn({d:.35,v:.14,fc:2600,to:900,q:.7}),Yt({f:300,to:110,d:.22,v:.2})},boing(){Yt({f:170,to:460,d:.13,v:.3,type:"triangle"}),Yt({f:460,to:220,t:.12,d:.2,v:.24,type:"triangle"})},whoosh(n=.14){yn({d:.28,v:n,fc:500,to:3600,q:1.4,a:.04})},ding(n=0){Xn(84+gs[n%8],0,.2,1)},yes(){or(76,0,.3),or(83,.09,.3),Xn(88,.18,.14)},no(){or(64,0,.26),or(60,.13,.26)},sparkle(){for(let n=0;n<7;n++)Xn(91+gs[bp(0,7)],n*.045,.07,.6)},star(n=0){Xn(79+gs[n%8],0,.2),Xn(91+gs[n%8],.07,.12),yn({d:.3,v:.03,type:"highpass",fc:7e3})},step(n){or(72+gs[n],0,.3),Xn(84+gs[n],.08,.14)},count(n){or(72+gs[n%8],0,.34),Xn(84+gs[n%8],0,.12)},doorbell(){Xn(88,0,.26,1.4),Xn(84,.45,.26,1.8)},fanfare(){Ya([72,76,79,84],.09,or,.3),Ya([84,88,91,96],.09,Xn,.12),[72,76,79,84].forEach(n=>Xn(n,.42,.12,1.6)),Yt({f:Tc(48),t:.42,d:.7,v:.22,type:"triangle"})},big(){Ya([67,72,76,79,null,76,79,84],.1,or,.3),Ya([79,84,88,91,null,88,91,96],.1,Xn,.1),[72,76,79,84,88].forEach(n=>Xn(n,.86,.12,2)),Yt({f:Tc(48),t:.86,d:1,v:.24,type:"triangle"}),yn({t:.86,d:.9,v:.05,type:"highpass",fc:6500})},roll(n=1){let e=Math.floor(n/.042);for(let t=0;t<e;t++)yn({t:t*.042,d:.05,v:.035+.08*t/e,fc:1700+t*12,q:1.3});yn({t:n,d:.6,v:.12,type:"highpass",fc:5200}),Yt({f:110,to:60,t:n,d:.3,v:.3})},lid(){[1180,1790,2650,3310].forEach((n,e)=>Yt({f:n,d:.5-e*.08,v:.09-e*.015})),yn({d:.04,v:.12,fc:4e3,q:1})},rattle(){for(let n=0;n<6;n++)yn({t:n*.07,d:.05,v:.1,fc:2400,q:2}),Yt({f:900+te(-200,200),t:n*.07,d:.04,v:.06})},nom(){for(let n=0;n<3;n++)Yt({f:250-n*20,to:140,t:n*.14,d:.08,v:.22,type:"triangle"}),yn({t:n*.14,d:.06,v:.08,type:"lowpass",fc:900})},slurp(){Yt({f:300,to:950,d:.26,v:.2}),yn({d:.26,v:.07,fc:900,to:2800,q:2})},hmm(){Yt({f:330,to:300,d:.18,v:.2,type:"triangle"}),Yt({f:300,to:470,t:.2,d:.26,v:.2,type:"triangle"})},robot(){[81,76,84].forEach((n,e)=>Yt({f:Tc(n),t:e*.075,d:.07,v:.1,type:"triangle"}))},whir(){Yt({f:200,to:1e3,d:.42,v:.08,type:"triangle"}),yn({d:.42,v:.05,fc:500,to:3200,q:3})},poof(){yn({d:.3,v:.2,type:"lowpass",fc:1400,to:300}),Yt({f:200,to:80,d:.22,v:.2})},quack(){Yt({f:520,to:380,d:.1,v:.2,type:"sawtooth"}),Yt({f:500,to:340,t:.14,d:.12,v:.2,type:"sawtooth"})},blech(){Yt({f:220,to:90,d:.35,v:.26,type:"sawtooth"}),yn({d:.3,v:.1,type:"lowpass",fc:700})},bubble(){let n=te(260,520);Yt({f:n,to:n*1.9,d:.07,v:.1})},creak(){Yt({f:90,to:190,d:.5,v:.14,type:"sawtooth"}),yn({d:.5,v:.04,fc:700,to:1600,q:5})},firework(){yn({d:.5,v:.08,fc:900,to:4500,q:3,a:.3}),yn({t:.55,d:.7,v:.16,type:"lowpass",fc:2600,to:300});for(let n=0;n<8;n++)Xn(88+gs[bp(0,7)],.6+n*.05,.05,.5)},cheer(){for(let n=0;n<14;n++)yn({t:n*.05,d:.5,v:.035,fc:1400+te(-500,1500),q:.6,a:.15});Ya([84,88,91,96,91,96],.07,Xn,.08)},yawn(){Yt({f:420,to:210,d:1,v:.14,type:"triangle",a:.3})},lullaby(){Ya([79,76,72,null,77,74,71,null,72],.34,Xn,.14)}},note(n,e=.34){n<0||(or(72+gs[n],0,e),Xn(84+gs[n],0,e*.3,.8))},sizzle(n){if(Ze){if(n&&!Sc){$a||yn({v:0,d:.01});let e=Ze.createBufferSource(),t=Ze.createBiquadFilter(),i=Ze.createGain();e.buffer=$a,e.loop=!0,t.type="highpass",t.frequency.value=4800,i.gain.value=0,i.gain.linearRampToValueAtTime(.035,Ze.currentTime+.5),e.connect(t),t.connect(i),i.connect(No),e.start(),Sc={src:e,g:i}}else if(!n&&Sc){let e=Sc;Sc=null,e.g.gain.linearRampToValueAtTime(0,Ze.currentTime+.4),e.src.stop(Ze.currentTime+.5)}}},setMusic(n){Ec=n,Ze&&Za.gain.setTargetAtTime(n?h0*Qe.base:0,Ze.currentTime,.15),n&&Qe.want?Qe.play(Qe.want):n||Qe.stop(.3)},setVoice(n){c0=n,n||nt.stop()},pause(n){v1=n,Ze&&(n?Ze.suspend().catch(()=>{}):Ze.resume().catch(()=>{}))}},Qe={files:{},buffers:{},loading:{},cur:null,want:"",dir:"",setFiles(n,e){Qe.dir=n,Qe.files=e},async load(n){return Qe.buffers[n]||!Ze||!Qe.files[n]?Qe.buffers[n]:(Qe.loading[n]||(Qe.loading[n]=fetch(Qe.dir+Qe.files[n].file).then(e=>{if(!e.ok)throw new Error("music "+e.status);return e.arrayBuffer()}).then(e=>new Promise((t,i)=>Ze.decodeAudioData(e,t,i))).then(e=>Qe.buffers[n]=e).catch(()=>(Qe.loading[n]=null,null))),Qe.loading[n])},async play(n,e=.8){if(Qe.want=n,!Ze||!Ec||Qe.cur&&Qe.cur.name===n)return;let t=await Qe.load(n);if(!t||Qe.want!==n||Qe.cur&&Qe.cur.name===n)return;Qe.stop(e);let i=Qe.files[n],s=Ze.createBufferSource(),r=Ze.createGain(),o=Ze.currentTime+.02,a=Math.min(i.start||0,t.duration*.25),l=Math.min(i.len||t.duration,t.duration-a);s.buffer=t,s.loop=!0,s.loopStart=a,s.loopEnd=a+l,r.gain.setValueAtTime(1e-4,o),r.gain.linearRampToValueAtTime(1,o+e),s.connect(r),r.connect(Za),s.start(o,a),Qe.cur={name:n,src:s,g:r,t0:o,len:l,beat:i.beat||0}},toBeat(){let n=Qe.cur;if(!n||!Ze||!n.beat||!Ec)return null;let e=(Ze.currentTime-n.t0)%n.len;return e<0?null:n.beat-e%n.beat},stop(n=.6){let e=Qe.cur;if(Qe.cur=null,!e||!Ze)return;let t=Ze.currentTime;e.g.gain.cancelScheduledValues(t),e.g.gain.setValueAtTime(e.g.gain.value,t),e.g.gain.linearRampToValueAtTime(1e-4,t+n);try{e.src.stop(t+n+.05)}catch{}},silence(n=.6){Qe.want="",Qe.stop(n)},base:1,ducked:!1,apply(n=.12){Ze&&Ec&&Za.gain.setTargetAtTime(h0*Qe.base*(Qe.ducked?ZS:1),Ze.currentTime,n)},duck(n){Qe.ducked=n,Qe.apply(n?.1:.35)},setBase(n){Qe.base=n,Qe.apply(.3)}};function KS(n,e){let t=n&&n.clips;if(!t)return!1;let i=0;for(let a in t)i=Math.max(i,t[a].o+t[a].n);if(i!==e.byteLength||n.bytes&&n.bytes!==e.byteLength)return!1;if(n.adler==null)return!0;let s=new Uint8Array(e),r=1,o=0;for(let a=0;a<s.length;){let l=Math.min(a+3800,s.length);for(;a<l;a++)r+=s[a],o+=r;r%=65521,o%=65521}return o*65536+r===n.adler}var nt={lang:"",index:null,bytes:null,cache:new Map,cur:null,ducks:0,async load(n,e="assets/voice/",t){if(nt.lang===n&&nt.index)return!0;nt.stop(),nt.index=null,nt.bytes=null,nt.cache.clear(),nt.lang=n;for(let i of[!1,!0])try{let s=i?{cache:"reload"}:void 0,r=await fetch(`${e}${n}.json`,s).then(c=>{if(!c.ok)throw new Error("voice index "+c.status);return c.json()}),o=await fetch(`${e}${n}.mp3`,s);if(!o.ok)throw new Error("voice pack "+o.status);let a,l=+o.headers.get("content-length")||0;if(o.body&&t){let c=o.body.getReader(),h=[],u=0;for(;;){let{done:p,value:x}=await c.read();if(p)break;h.push(x),u+=x.length,l&&t(Math.min(1,u/l))}let f=new Uint8Array(u),d=0;for(let p of h)f.set(p,d),d+=p.length;a=f.buffer}else a=await o.arrayBuffer();if(nt.lang!==n)return!1;if(!KS(r,a))continue;return nt.index=r.clips,nt.bytes=a,!0}catch{break}return nt.index=null,nt.bytes=null,!1},has(n){return!!(nt.index&&nt.index[n])},info(n){return nt.index?nt.index[n]:null},decode(n){if(nt.cache.has(n))return nt.cache.get(n);let e=nt.index&&nt.index[n];if(!e||!Ze||!nt.bytes)return Promise.resolve(null);let t=new Promise(i=>{try{Ze.decodeAudioData(nt.bytes.slice(e.o,e.o+e.n),i,()=>i(null))}catch{i(null)}});return nt.cache.set(n,t),nt.cache.size>60&&nt.cache.delete(nt.cache.keys().next().value),t},warm(n){for(let e of n)e&&nt.has(e)&&nt.decode(e)},async say(n,{interrupt:e=!0,gain:t=1}={}){let i=nt.index&&nt.index[n];if(!i||!c0||!Ze)return{dur:i?i.d:0,env:i&&i.e||"",silent:!0,missing:!i};let s=await nt.decode(n);if(!s||!c0)return{dur:i.d,env:i.e||"",silent:!0};e&&nt.stop(.06);let r=Ze.createBufferSource(),o=Ze.createGain();r.buffer=s,o.gain.value=t,r.connect(o),o.connect(If);let a={src:r,g:o,id:n};return nt.cur=a,nt.ducks++===0&&Qe.duck(!0),r.onended=()=>{nt.cur===a&&(nt.cur=null),--nt.ducks<=0&&(nt.ducks=0,Qe.duck(!1))},r.start(),{dur:s.duration,env:i.e||"",silent:!1}},stop(n=.05){let e=nt.cur;if(nt.cur=null,!e||!Ze)return;let t=Ze.currentTime;e.g.gain.setValueAtTime(e.g.gain.value,t),e.g.gain.linearRampToValueAtTime(1e-4,t+n);try{e.src.stop(t+n+.02)}catch{}}};var b1={cast:{narrator:"The voice of the game. A warm, bright, smiling woman, like the host of a preschool TV show. Lively, clear, never flat.",bobo:"Bobo, a small friendly toy robot who helps the child cook. Sounds like a cheerful, bouncy young boy, NOT a monotone machine.",bunny:"Small plush bunny. Sweet, gentle, high little-girl voice.",monkey:"Cheeky plush monkey. Quick, energetic, high boy voice.",pig:"Jolly plush piglet. Round, giggly, mid pitch.",panda:"Calm plush panda. Soft, slow, a little lower.",cat:"Elegant plush kitten. Light, purring, high.",bear:"Big plush bear. Deep, warm, slow, kind.",fox:"Clever plush fox. Bright, quick, mid-high.",frog:"Funny plush frog. Bouncy, a bit croaky, mid-low.",penguin:"Tiny polite plush penguin. Very high and small.",elephant:"Gentle giant plush elephant. Deepest voice, slow.",puppy:"Over-excited plush puppy. Fast, high, panting with joy.",unicorn:"Dreamy plush unicorn. Sing-song, sparkly, high girl voice."},lines:[{id:"n.title",who:"narrator",mood:"excited",en:"Starlight Kitchen!",zh:"\u661F\u5149\u53A8\u623F\uFF01"},{id:"n.welcome",who:"narrator",mood:"warm",en:"Welcome, little chef! Let's cook!",zh:"\u6B22\u8FCE\u4F60\uFF0C\u5C0F\u53A8\u5E08\uFF01\u6211\u4EEC\u6765\u505A\u996D\u5427\uFF01"},{id:"n.doorbell.1",who:"narrator",mood:"excited",en:"Ding dong! Somebody is here!",zh:"\u53EE\u549A\uFF01\u6709\u670B\u53CB\u6765\u5566\uFF01"},{id:"n.doorbell.2",who:"narrator",mood:"question",en:"Knock knock! Who could it be?",zh:"\u549A\u549A\u549A\uFF01\u4F1A\u662F\u8C01\u5462\uFF1F"},{id:"n.here.bunny",who:"narrator",mood:"excited",en:"It's Bunny!",zh:"\u662F\u5C0F\u5154\uFF01"},{id:"n.here.monkey",who:"narrator",mood:"excited",en:"It's Monkey!",zh:"\u662F\u5C0F\u7334\uFF01"},{id:"n.here.pig",who:"narrator",mood:"excited",en:"It's Piggy!",zh:"\u662F\u5C0F\u732A\uFF01"},{id:"n.here.panda",who:"narrator",mood:"excited",en:"It's Panda!",zh:"\u662F\u718A\u732B\uFF01"},{id:"n.here.cat",who:"narrator",mood:"excited",en:"It's Kitty!",zh:"\u662F\u5C0F\u732B\uFF01"},{id:"n.here.bear",who:"narrator",mood:"excited",en:"It's Bear!",zh:"\u662F\u5C0F\u718A\uFF01"},{id:"n.here.fox",who:"narrator",mood:"excited",en:"It's Fox!",zh:"\u662F\u5C0F\u72D0\u72F8\uFF01"},{id:"n.here.frog",who:"narrator",mood:"excited",en:"It's Froggy!",zh:"\u662F\u5C0F\u9752\u86D9\uFF01"},{id:"n.here.penguin",who:"narrator",mood:"excited",en:"It's Penguin!",zh:"\u662F\u5C0F\u4F01\u9E45\uFF01"},{id:"n.here.puppy",who:"narrator",mood:"excited",en:"It's Puppy!",zh:"\u662F\u5C0F\u72D7\uFF01"},{id:"n.here.elephant",who:"narrator",mood:"excited",en:"It's Ellie!",zh:"\u662F\u5C0F\u8C61\uFF01"},{id:"n.here.unicorn",who:"narrator",mood:"excited",en:"It's Unicorn!",zh:"\u662F\u72EC\u89D2\u517D\uFF01"},{id:"n.ask",who:"narrator",mood:"question",en:"What would our friend like? Tap to ask!",zh:"\u670B\u53CB\u60F3\u5403\u4EC0\u4E48\u5462\uFF1F\u70B9\u4E00\u70B9\uFF0C\u95EE\u95EE\u770B\uFF01"},{id:"n.ask2",who:"narrator",mood:"warm",en:"Is Bobo right? Let's ask our friend!",zh:"\u6CE2\u6CE2\u8BF4\u5F97\u5BF9\u5417\uFF1F\u6211\u4EEC\u95EE\u95EE\u670B\u53CB\u5427\uFF01"},{id:"n.know",who:"narrator",mood:"excited",en:"Now we know! Asking is the best way.",zh:"\u73B0\u5728\u77E5\u9053\u5566\uFF01\u95EE\u4E00\u95EE\u6700\u7BA1\u7528\u3002"},{id:"n.pick",who:"narrator",mood:"excited",en:"Find the food on the card, and pop it in the pot!",zh:"\u7167\u7740\u5361\u7247\u627E\u98DF\u6750\uFF0C\u653E\u8FDB\u9505\u91CC\uFF01"},{id:"n.pick2",who:"narrator",mood:"question",en:"What goes in the pot? Look at the card!",zh:"\u9505\u91CC\u8981\u653E\u4EC0\u4E48\uFF1F\u770B\u770B\u5361\u7247\uFF01"},{id:"n.memory",who:"narrator",mood:"warm",en:"Remember the card! Tap it if you want to peek.",zh:"\u8BB0\u4F4F\u5361\u7247\u54E6\uFF01\u60F3\u518D\u770B\u4E00\u773C\uFF0C\u5C31\u70B9\u4E00\u70B9\u5B83\u3002"},{id:"n.food.carrot",who:"narrator",mood:"excited",en:"Carrot!",zh:"\u80E1\u841D\u535C\uFF01"},{id:"n.food.tomato",who:"narrator",mood:"excited",en:"Tomato!",zh:"\u756A\u8304\uFF01"},{id:"n.food.banana",who:"narrator",mood:"excited",en:"Banana!",zh:"\u9999\u8549\uFF01"},{id:"n.food.strawberry",who:"narrator",mood:"excited",en:"Strawberry!",zh:"\u8349\u8393\uFF01"},{id:"n.food.milk",who:"narrator",mood:"excited",en:"Milk!",zh:"\u725B\u5976\uFF01"},{id:"n.food.bread",who:"narrator",mood:"excited",en:"Bread!",zh:"\u9762\u5305\uFF01"},{id:"n.food.cheese",who:"narrator",mood:"excited",en:"Cheese!",zh:"\u5976\u916A\uFF01"},{id:"n.food.rice",who:"narrator",mood:"excited",en:"Rice!",zh:"\u767D\u7C73\u996D\uFF01"},{id:"n.food.egg",who:"narrator",mood:"excited",en:"Egg!",zh:"\u9E21\u86CB\uFF01"},{id:"n.food.corn",who:"narrator",mood:"excited",en:"Corn!",zh:"\u7389\u7C73\uFF01"},{id:"n.food.noodles",who:"narrator",mood:"excited",en:"Noodles!",zh:"\u9762\u6761\uFF01"},{id:"n.food.fish",who:"narrator",mood:"excited",en:"Fish!",zh:"\u4E00\u6761\u9C7C\uFF01"},{id:"n.food.mushroom",who:"narrator",mood:"excited",en:"Mushroom!",zh:"\u8611\u83C7\uFF01"},{id:"n.food.honey",who:"narrator",mood:"excited",en:"Honey!",zh:"\u8702\u871C\uFF01"},{id:"n.food.salt",who:"narrator",mood:"excited",en:"Salt!",zh:"\u4E00\u70B9\u76D0\uFF01"},{id:"n.food.herb",who:"narrator",mood:"excited",en:"Herbs!",zh:"\u9999\u8349\uFF01"},{id:"n.food.lemon",who:"narrator",mood:"excited",en:"Lemon!",zh:"\u67E0\u6AAC\uFF01"},{id:"n.food.ice",who:"narrator",mood:"excited",en:"Ice!",zh:"\u51B0\u5757\uFF01"},{id:"n.food.cherry",who:"narrator",mood:"excited",en:"Cherry!",zh:"\u6A31\u6843\uFF01"},{id:"n.food.sock",who:"narrator",mood:"excited",en:"A sock!",zh:"\u889C\u5B50\uFF01"},{id:"n.food.duck",who:"narrator",mood:"excited",en:"A rubber duck!",zh:"\u5C0F\u9E2D\u5B50\uFF01"},{id:"n.wrong.1",who:"narrator",mood:"gentle",en:"Oops, not that one. Look at the card!",zh:"\u54CE\u5440\uFF0C\u4E0D\u662F\u8FD9\u4E2A\u3002\u770B\u770B\u5361\u7247\uFF01"},{id:"n.wrong.2",who:"narrator",mood:"gentle",en:"Let's try another one!",zh:"\u55EF\uFF0C\u6362\u4E00\u4E2A\u8BD5\u8BD5\uFF01"},{id:"n.silly.1",who:"narrator",mood:"silly",en:"That doesn't go in the pot! Silly!",zh:"\u8FD9\u4E2A\u53EF\u4E0D\u80FD\u653E\u8FDB\u9505\u91CC\uFF01\u592A\u9017\u5566\uFF01"},{id:"n.silly.2",who:"narrator",mood:"silly",en:"Oh no, no, no! Not in the pot!",zh:"\u54C8\u54C8\uFF01\u4E0D\u884C\u4E0D\u884C\uFF01\u4E0D\u80FD\u653E\u8FDB\u9505\uFF01"},{id:"n.stir",who:"narrator",mood:"excited",en:"Stir, stir, stir! Round and round!",zh:"\u6405\u62CC\u6405\u62CC\uFF01\u8F6C\u5440\u8F6C\uFF01"},{id:"n.stirmore",who:"narrator",mood:"excited",en:"Keep stirring!",zh:"\u7EE7\u7EED\u6405\u62CC\uFF01"},{id:"n.stirdone",who:"narrator",mood:"excited",en:"It's bubbling! Well done!",zh:"\u5495\u561F\u5495\u561F\u5192\u6CE1\u5566\uFF01\u771F\u68D2\uFF01"},{id:"n.taste",who:"narrator",mood:"warm",en:"One little taste first. Does our friend like it?",zh:"\u5148\u5C1D\u4E00\u5C0F\u53E3\u3002\u670B\u53CB\u559C\u6B22\u5417\uFF1F"},{id:"n.fixpick",who:"narrator",mood:"question",en:"Which one is it? Tap it!",zh:"\u662F\u54EA\u4E00\u4E2A\u5462\uFF1F\u70B9\u4E00\u70B9\uFF01"},{id:"n.fixwrong",who:"narrator",mood:"gentle",en:"Not that one. Try again!",zh:"\u4E0D\u662F\u8FD9\u4E2A\u3002\u518D\u8BD5\u4E00\u6B21\uFF01"},{id:"n.fixed",who:"narrator",mood:"excited",en:"You fixed it! Tasting makes it better.",zh:"\u4F60\u628A\u5B83\u53D8\u597D\u5403\u5566\uFF01\u5C1D\u4E00\u5C1D\uFF0C\u5C31\u4F1A\u66F4\u597D\u3002"},{id:"n.tada",who:"narrator",mood:"excited",en:"Ta-da!",zh:"\u505A\u597D\u5566\uFF01"},{id:"n.dish.soup",who:"narrator",mood:"excited",en:"Carrot soup!",zh:"\u80E1\u841D\u535C\u6C64\uFF01"},{id:"n.dish.smoothie",who:"narrator",mood:"excited",en:"Fruit smoothie!",zh:"\u6C34\u679C\u5976\u6614\uFF01"},{id:"n.dish.pizza",who:"narrator",mood:"excited",en:"Pizza!",zh:"\u62AB\u8428\uFF01"},{id:"n.dish.rice",who:"narrator",mood:"excited",en:"Egg fried rice!",zh:"\u86CB\u7092\u996D\uFF01"},{id:"n.dish.noodles",who:"narrator",mood:"excited",en:"Fish noodles!",zh:"\u4E00\u7897\u9C7C\u6C64\u9762\uFF01"},{id:"n.dish.pancakes",who:"narrator",mood:"excited",en:"Honey pancakes!",zh:"\u8702\u871C\u677E\u997C\uFF01"},{id:"n.dish.stew",who:"narrator",mood:"excited",en:"Veggie stew!",zh:"\u852C\u83DC\u7096\u9505\uFF01"},{id:"n.dish.cornSoup",who:"narrator",mood:"excited",en:"Corn soup!",zh:"\u7389\u7C73\u6D53\u6C64\uFF01"},{id:"n.dish.fruitSalad",who:"narrator",mood:"excited",en:"Fruit salad!",zh:"\u6C34\u679C\u6C99\u62C9\uFF01"},{id:"n.dish.toast",who:"narrator",mood:"excited",en:"Cheese toast!",zh:"\u4E00\u4EFD\u5976\u916A\u5410\u53F8\uFF01"},{id:"n.dish.mushroomRice",who:"narrator",mood:"excited",en:"Mushroom rice!",zh:"\u8611\u83C7\u996D\uFF01"},{id:"n.dish.tomatoNoodles",who:"narrator",mood:"excited",en:"Tomato noodles!",zh:"\u756A\u8304\u9E21\u86CB\u9762\uFF01"},{id:"n.share",who:"narrator",mood:"excited",en:"Look! More friends are hungry!",zh:"\u770B\uFF01\u53C8\u6765\u4E86\u597D\u591A\u997F\u809A\u5B50\u7684\u670B\u53CB\uFF01"},{id:"n.serve",who:"narrator",mood:"warm",en:"Tap each friend to give them a plate. Let's count!",zh:"\u70B9\u4E00\u70B9\u6BCF\u4F4D\u670B\u53CB\uFF0C\u7ED9\u4ED6\u4EEC\u4E00\u4EBA\u4E00\u76D8\u3002\u6211\u4EEC\u6765\u6570\u4E00\u6570\uFF01"},{id:"n.count.1",who:"narrator",mood:"excited",en:"One!",zh:"\u4E00\u4E2A\uFF01"},{id:"n.count.2",who:"narrator",mood:"excited",en:"Two!",zh:"\u4E24\u4E2A\uFF01"},{id:"n.count.3",who:"narrator",mood:"excited",en:"Three!",zh:"\u4E09\u4E2A\uFF01"},{id:"n.count.4",who:"narrator",mood:"excited",en:"Four!",zh:"\u56DB\u4E2A\uFF01"},{id:"n.count.5",who:"narrator",mood:"excited",en:"Five!",zh:"\u4E94\u4E2A\uFF01"},{id:"n.all",who:"narrator",mood:"excited",en:"Everyone has a plate!",zh:"\u6BCF\u4E2A\u4EBA\u90FD\u6709\u5566\uFF01"},{id:"n.town",who:"narrator",mood:"excited",en:"And there's more for the town! Look, a light came on!",zh:"\u8FD8\u6709\u591A\u7684\u9001\u7ED9\u5C0F\u57CE\uFF01\u770B\uFF0C\u4E00\u76CF\u706F\u4EAE\u4E86\uFF01"},{id:"n.party",who:"narrator",mood:"excited",en:"Dance party!",zh:"\u8DF3\u821E\u6D3E\u5BF9\uFF01"},{id:"n.star.ask",who:"narrator",mood:"excited",en:"A star for asking!",zh:"\u4F1A\u95EE\u95EE\u9898\uFF0C\u5F97\u4E00\u9897\u661F\uFF01"},{id:"n.star.taste",who:"narrator",mood:"excited",en:"A star for tasting and fixing!",zh:"\u4F1A\u5C1D\u4F1A\u6539\uFF0C\u5F97\u4E00\u9897\u661F\uFF01"},{id:"n.star.share",who:"narrator",mood:"excited",en:"A star for sharing!",zh:"\u4F1A\u5206\u4EAB\uFF0C\u5F97\u4E00\u9897\u661F\uFF01"},{id:"n.praise.1",who:"narrator",mood:"excited",en:"Great job!",zh:"\u771F\u68D2\uFF01"},{id:"n.praise.2",who:"narrator",mood:"excited",en:"Wonderful!",zh:"\u592A\u597D\u4E86\uFF01"},{id:"n.praise.3",who:"narrator",mood:"excited",en:"You did it!",zh:"\u4F60\u505A\u5230\u4E86\uFF01"},{id:"n.praise.4",who:"narrator",mood:"excited",en:"Super chef!",zh:"\u8D85\u7EA7\u5C0F\u53A8\u5E08\uFF01"},{id:"n.praise.5",who:"narrator",mood:"excited",en:"Amazing!",zh:"\u592A\u5389\u5BB3\u4E86\uFF01"},{id:"n.praise.6",who:"narrator",mood:"excited",en:"Hooray!",zh:"\u597D\u6781\u4E86\uFF01"},{id:"n.gift",who:"narrator",mood:"excited",en:"A present! Tap, tap, tap!",zh:"\u6709\u793C\u7269\uFF01\u70B9\u70B9\u70B9\uFF01"},{id:"n.gift.hat",who:"narrator",mood:"excited",en:"A new hat for Bobo!",zh:"\u6CE2\u6CE2\u7684\u65B0\u5E3D\u5B50\uFF01"},{id:"n.gift.pot",who:"narrator",mood:"excited",en:"A shiny new pot!",zh:"\u4EAE\u95EA\u95EA\u7684\u65B0\u9505\u5B50\uFF01"},{id:"n.gift.toy",who:"narrator",mood:"excited",en:"A new toy for the windowsill!",zh:"\u7A97\u53F0\u4E0A\u7684\u65B0\u73A9\u5177\uFF01"},{id:"n.gift.bonus",who:"narrator",mood:"excited",en:"A golden star!",zh:"\u4E00\u9897\u91D1\u8272\u7684\u661F\u661F\uFF01"},{id:"n.jar",who:"narrator",mood:"excited",en:"The star jar is full!",zh:"\u661F\u661F\u7F50\u88C5\u6EE1\u5566\uFF01"},{id:"n.chest",who:"narrator",mood:"excited",en:"A treasure chest! Tap to open it!",zh:"\u4E00\u4E2A\u5B9D\u7BB1\uFF01\u70B9\u4E00\u70B9\u6253\u5F00\u5B83\uFF01"},{id:"n.newfriend",who:"narrator",mood:"excited",en:"A new friend is coming to town!",zh:"\u5C0F\u57CE\u91CC\u6765\u4E86\u4E00\u4F4D\u65B0\u670B\u53CB\uFF01"},{id:"n.newdish",who:"narrator",mood:"excited",en:"A new recipe!",zh:"\u4E00\u9053\u65B0\u83DC\u8C31\uFF01"},{id:"n.daily",who:"narrator",mood:"warm",en:"Good to see you! The moon left you three stars.",zh:"\u89C1\u5230\u4F60\u771F\u597D\uFF01\u6708\u4EAE\u9001\u7ED9\u4F60\u4E09\u9897\u661F\u661F\u3002"},{id:"n.sleepy",who:"narrator",mood:"gentle",en:"The kitchen is getting sleepy. See you tomorrow, little chef!",zh:"\u53A8\u623F\u56F0\u5566\u3002\u660E\u5929\u89C1\uFF0C\u5C0F\u53A8\u5E08\uFF01"},{id:"n.next",who:"narrator",mood:"question",en:"Who is coming next?",zh:"\u4E0B\u4E00\u4F4D\u4F1A\u662F\u8C01\u5462\uFF1F"},{id:"n.townfull",who:"narrator",mood:"excited",en:"The whole town is shining! You did that, one dish at a time!",zh:"\u6574\u5EA7\u5C0F\u57CE\u90FD\u4EAE\u5566\uFF01\u8FD9\u662F\u4F60\u4E00\u9053\u83DC\u4E00\u9053\u83DC\u505A\u51FA\u6765\u7684\uFF01"},{id:"n.grad",who:"narrator",mood:"excited",en:"You are a Star Chef!",zh:"\u4F60\u662F\u661F\u661F\u5927\u53A8\uFF01"},{id:"n.hint",who:"narrator",mood:"warm",en:"Tap the shining one!",zh:"\u70B9\u4E00\u70B9\u53D1\u5149\u7684\u90A3\u4E2A\uFF01"},{id:"n.wear",who:"narrator",mood:"excited",en:"Looking good, Bobo!",zh:"\u6CE2\u6CE2\u771F\u597D\u770B\uFF01"},{id:"b.hello",who:"bobo",mood:"excited",en:"Hi! I'm Bobo! Let's cook together!",zh:"\u55E8\uFF01\u6211\u662F\u6CE2\u6CE2\uFF01\u6211\u4EEC\u4E00\u8D77\u505A\u996D\u5427\uFF01"},{id:"b.ready.1",who:"bobo",mood:"excited",en:"Beep boop! Bobo is ready!",zh:"\u54D4\u54D4\u5575\uFF01\u6CE2\u6CE2\u51C6\u5907\u597D\u5566\uFF01"},{id:"b.ready.2",who:"bobo",mood:"excited",en:"A hungry friend! Let's help!",zh:"\u6709\u670B\u53CB\u997F\u5566\uFF01\u6211\u4EEC\u6765\u5E2E\u5FD9\uFF01"},{id:"b.guess.sock",who:"bobo",mood:"silly",en:"I know, I know! Our friend wants\u2026 a sock!",zh:"\u6211\u77E5\u9053\u6211\u77E5\u9053\uFF01\u670B\u53CB\u60F3\u5403\u2026\u2026\u889C\u5B50\uFF01"},{id:"b.guess.duck",who:"bobo",mood:"silly",en:"Ooh, I know! Our friend wants\u2026 a rubber duck!",zh:"\u54E6\uFF0C\u6211\u77E5\u9053\uFF01\u670B\u53CB\u60F3\u5403\u2026\u2026\u5C0F\u9E2D\u5B50\uFF01"},{id:"b.guessoops",who:"bobo",mood:"silly",en:"Oopsie! Asking is better than guessing!",zh:"\u54CE\u5440\uFF01\u95EE\u4E00\u95EE\u6BD4\u778E\u731C\u597D\uFF01"},{id:"b.check.1",who:"bobo",mood:"question",en:"I'll help! Does this one go in?",zh:"\u6211\u6765\u5E2E\u5FD9\uFF01\u8FD9\u4E2A\u8981\u653E\u8FDB\u53BB\u5417\uFF1F"},{id:"b.check.2",who:"bobo",mood:"question",en:"Ooh, ooh! How about this one?",zh:"\u54E6\u54E6\uFF01\u8FD9\u4E2A\u600E\u4E48\u6837\uFF1F"},{id:"b.checkright",who:"bobo",mood:"excited",en:"Yes! Good checking, chef!",zh:"\u5BF9\u5566\uFF01\u5C0F\u53A8\u5E08\u68C0\u67E5\u5F97\u771F\u597D\uFF01"},{id:"b.checkoops.1",who:"bobo",mood:"silly",en:"Oops! Silly me! Thank you for checking!",zh:"\u54CE\u5440\uFF01\u6211\u5F04\u9519\u5566\uFF01\u8C22\u8C22\u4F60\u5E2E\u6211\u68C0\u67E5\uFF01"},{id:"b.checkoops.2",who:"bobo",mood:"silly",en:"Whoops! Good thing you checked!",zh:"\u54CE\u54DF\uFF01\u591A\u4E8F\u4F60\u5E2E\u6211\u68C0\u67E5\uFF01"},{id:"b.checklook",who:"bobo",mood:"warm",en:"Let's look at the card again!",zh:"\u55EF\uFF0C\u518D\u770B\u770B\u5361\u7247\u5427\uFF01"},{id:"b.blech",who:"bobo",mood:"silly",en:"Uh-oh! That doesn't go in! Let's look carefully.",zh:"\u7CDF\u7CD5\uFF01\u8FD9\u4E2A\u4E0D\u80FD\u653E\uFF01\u6211\u4EEC\u4ED4\u7EC6\u770B\u770B\u3002"},{id:"b.heat",who:"bobo",mood:"excited",en:"I'll make it hot. You stir!",zh:"\u6211\u6765\u52A0\u70ED\uFF0C\u4F60\u6765\u6405\uFF01"},{id:"b.hot",who:"bobo",mood:"excited",en:"Hot, hot, hot!",zh:"\u70ED\u70ED\u70ED\uFF01"},{id:"b.topping.salt",who:"bobo",mood:"warm",en:"It needs a little salt!",zh:"\u8981\u52A0\u4E00\u70B9\u76D0\uFF01"},{id:"b.topping.herb",who:"bobo",mood:"warm",en:"It needs some green herbs!",zh:"\u8981\u52A0\u4E00\u70B9\u9999\u8349\uFF01"},{id:"b.topping.lemon",who:"bobo",mood:"warm",en:"It needs a squeeze of lemon!",zh:"\u8981\u6324\u4E00\u70B9\u67E0\u6AAC\uFF01"},{id:"b.topping.ice",who:"bobo",mood:"warm",en:"It needs some ice!",zh:"\u8981\u52A0\u4E00\u4E9B\u51B0\u5757\uFF01"},{id:"b.topping.cherry",who:"bobo",mood:"warm",en:"It needs a cherry on top!",zh:"\u4E0A\u9762\u8981\u653E\u4E00\u9897\u6A31\u6843\uFF01"},{id:"b.copy",who:"bobo",mood:"excited",en:"I remember the recipe! I can make lots and lots!",zh:"\u6211\u8BB0\u4F4F\u83DC\u8C31\u5566\uFF01\u6211\u53EF\u4EE5\u505A\u597D\u591A\u597D\u591A\uFF01"},{id:"b.copy2",who:"bobo",mood:"excited",en:"Beep beep! One more coming up!",zh:"\u54D4\u54D4\uFF01\u518D\u6765\u4E00\u76D8\uFF01"},{id:"b.yay.1",who:"bobo",mood:"excited",en:"Woo-hoo!",zh:"\u54C7\u54E6\uFF01"},{id:"b.yay.2",who:"bobo",mood:"excited",en:"We did it!",zh:"\u6211\u4EEC\u505A\u5230\u5566\uFF01"},{id:"b.yay.3",who:"bobo",mood:"excited",en:"High five, chef!",zh:"\u5C0F\u53A8\u5E08\uFF0C\u6211\u4EEC\u51FB\u638C\u5427\uFF01"},{id:"b.hint.1",who:"bobo",mood:"warm",en:"Hey! Try this one!",zh:"\u5618\uFF01\u8BD5\u8BD5\u8FD9\u4E2A\uFF01"},{id:"b.hint.2",who:"bobo",mood:"warm",en:"Look! This one is shining!",zh:"\u770B\uFF01\u8FD9\u4E2A\u5728\u53D1\u5149\uFF01"},{id:"b.hat",who:"bobo",mood:"excited",en:"Ooh! Do I look fancy?",zh:"\u54C7\uFF01\u6211\u597D\u770B\u5417\uFF1F"},{id:"b.bye",who:"bobo",mood:"gentle",en:"Bye-bye! See you tomorrow!",zh:"\u62DC\u62DC\uFF01\u660E\u5929\u89C1\uFF01"},{id:"b.team",who:"bobo",mood:"excited",en:"You and me, chef! What a team!",zh:"\u4F60\u548C\u6211\uFF0C\u5C0F\u53A8\u5E08\uFF01\u6211\u4EEC\u662F\u6700\u4F73\u62CD\u6863\uFF01"},{id:"b.tap",who:"bobo",mood:"silly",en:"That tickles!",zh:"\u597D\u75D2\u5440\uFF01"},{id:"f.bunny.hello",who:"bunny",mood:"warm",en:"Hello! I'm Bunny. My tummy is so empty!",zh:"\u4F60\u597D\uFF01\u6211\u662F\u5C0F\u5154\u3002\u6211\u7684\u809A\u5B50\u7A7A\u7A7A\u7684\uFF01"},{id:"f.bunny.wish.soup",who:"bunny",mood:"warm",en:"May I have carrot soup, please? I love carrots!",zh:"\u6211\u60F3\u559D\u80E1\u841D\u535C\u6C64\uFF0C\u53EF\u4EE5\u5417\uFF1F\u6211\u6700\u7231\u80E1\u841D\u535C\uFF01"},{id:"f.bunny.wish.smoothie",who:"bunny",mood:"warm",en:"A fruit smoothie, please! Pink is my favourite!",zh:"\u6211\u60F3\u559D\u6C34\u679C\u5976\u6614\uFF01\u6211\u6700\u559C\u6B22\u7C89\u7EA2\u8272\uFF01"},{id:"f.bunny.wish.stew",who:"bunny",mood:"warm",en:"Veggie stew, please! Warm and cosy!",zh:"\u6211\u60F3\u5403\u852C\u83DC\u7096\u9505\uFF01\u6696\u6696\u7684\uFF01"},{id:"f.bunny.nosilly",who:"bunny",mood:"silly",en:"No, no! Silly Bobo!",zh:"\u4E0D\u662F\u4E0D\u662F\uFF01\u6CE2\u6CE2\u731C\u9519\u5566\uFF01"},{id:"f.bunny.hmm",who:"bunny",mood:"question",en:"Ooh\u2026 it needs a little something.",zh:"\u55EF\u2026\u2026\u597D\u50CF\u5C11\u4E86\u4E00\u70B9\u4EC0\u4E48\u3002"},{id:"f.bunny.yum",who:"bunny",mood:"excited",en:"Yummy! It's just right!",zh:"\u771F\u597D\u5403\uFF01\u521A\u521A\u597D\uFF01"},{id:"f.bunny.thanks",who:"bunny",mood:"warm",en:"Thank you, little chef!",zh:"\u8C22\u8C22\u4F60\uFF0C\u5C0F\u53A8\u5E08\uFF01"},{id:"f.monkey.hello",who:"monkey",mood:"excited",en:"Ooh ooh! I'm Monkey! I'm hungry, hungry, hungry!",zh:"\u54E6\u54E6\uFF01\u6211\u662F\u5C0F\u7334\uFF01\u6211\u997F\u5566\u997F\u5566\u997F\u5566\uFF01"},{id:"f.monkey.wish.smoothie",who:"monkey",mood:"excited",en:"A fruit smoothie, please! With bananas!",zh:"\u6211\u8981\u6C34\u679C\u5976\u6614\uFF01\u8981\u653E\u9999\u8549\uFF01"},{id:"f.monkey.wish.pancakes",who:"monkey",mood:"excited",en:"Honey pancakes! A big, big stack!",zh:"\u8702\u871C\u677E\u997C\uFF01\u8981\u9AD8\u9AD8\u7684\u4E00\u5927\u53E0\uFF01"},{id:"f.monkey.wish.fruitSalad",who:"monkey",mood:"excited",en:"Fruit salad, please! Yum yum!",zh:"\u6211\u8981\u6C34\u679C\u6C99\u62C9\uFF01\u597D\u5403\u597D\u5403\uFF01"},{id:"f.monkey.nosilly",who:"monkey",mood:"silly",en:"Hee hee! No way, Bobo!",zh:"\u563B\u563B\uFF01\u624D\u4E0D\u662F\u5462\uFF0C\u6CE2\u6CE2\uFF01"},{id:"f.monkey.hmm",who:"monkey",mood:"question",en:"Ooh ooh! Not yet! It needs something!",zh:"\u55EF\uFF01\u8FD8\u4E0D\u884C\uFF0C\u8FD8\u5C11\u70B9\u4E1C\u897F\uFF01"},{id:"f.monkey.yum",who:"monkey",mood:"excited",en:"Wow! So yummy!",zh:"\u54C7\uFF01\u592A\u597D\u5403\u5566\uFF01"},{id:"f.monkey.thanks",who:"monkey",mood:"excited",en:"Thanks, chef! You're the best!",zh:"\u8C22\u8C22\u5C0F\u53A8\u5E08\uFF01\u4F60\u6700\u68D2\uFF01"},{id:"f.pig.hello",who:"pig",mood:"excited",en:"Oink oink! I'm Piggy! Is it lunch time yet?",zh:"\u54FC\u54FC\uFF01\u6211\u662F\u5C0F\u732A\uFF01\u5F00\u996D\u4E86\u5417\uFF1F"},{id:"f.pig.wish.pizza",who:"pig",mood:"excited",en:"Pizza, please! Pizza, pizza, pizza!",zh:"\u6211\u8981\u62AB\u8428\uFF01\u62AB\u8428\u62AB\u8428\u62AB\u8428\uFF01"},{id:"f.pig.wish.soup",who:"pig",mood:"excited",en:"Carrot soup, please! A great big bowl!",zh:"\u6211\u8981\u80E1\u841D\u535C\u6C64\uFF01\u8981\u4E00\u5927\u7897\uFF01"},{id:"f.pig.wish.toast",who:"pig",mood:"excited",en:"Cheese toast, please! Extra cheesy!",zh:"\u6211\u8981\u5976\u916A\u5410\u53F8\uFF01\u591A\u591A\u7684\u5976\u916A\uFF01"},{id:"f.pig.nosilly",who:"pig",mood:"silly",en:"Oink! No, Bobo! That's not food!",zh:"\u54FC\u54FC\uFF01\u4E0D\u5BF9\u4E0D\u5BF9\uFF0C\u6CE2\u6CE2\uFF01\u90A3\u4E2A\u4E0D\u80FD\u5403\uFF01"},{id:"f.pig.hmm",who:"pig",mood:"question",en:"Ooh\u2026 almost! It needs a little more.",zh:"\u54FC\u54FC\uFF0C\u5DEE\u4E00\u70B9\u70B9\uFF01\u8FD8\u8981\u52A0\u4E00\u70B9\u3002"},{id:"f.pig.yum",who:"pig",mood:"excited",en:"Yum yum yum! Delicious!",zh:"\u597D\u5403\u597D\u5403\u597D\u5403\uFF01\u592A\u9999\u5566\uFF01"},{id:"f.pig.thanks",who:"pig",mood:"warm",en:"Thank you! My tummy is happy!",zh:"\u8C22\u8C22\u4F60\uFF01\u6211\u7684\u809A\u5B50\u597D\u5F00\u5FC3\uFF01"},{id:"f.panda.hello",who:"panda",mood:"gentle",en:"Hello. I'm Panda. I walked here very slowly.",zh:"\u4F60\u597D\u3002\u6211\u662F\u718A\u732B\u3002\u6211\u6162\u6162\u5730\u8D70\u8FC7\u6765\u7684\u3002"},{id:"f.panda.wish.rice",who:"panda",mood:"gentle",en:"May I have egg fried rice, please?",zh:"\u6211\u60F3\u5403\u86CB\u7092\u996D\uFF0C\u53EF\u4EE5\u5417\uFF1F"},{id:"f.panda.wish.noodles",who:"panda",mood:"gentle",en:"Fish noodles, please. Nice and warm.",zh:"\u6211\u60F3\u5403\u9C7C\u6C64\u9762\u3002\u70ED\u4E4E\u4E4E\u7684\u3002"},{id:"f.panda.wish.mushroomRice",who:"panda",mood:"gentle",en:"Mushroom rice, please. My favourite.",zh:"\u6211\u60F3\u5403\u8611\u83C7\u996D\u3002\u6211\u7684\u6700\u7231\u3002"},{id:"f.panda.nosilly",who:"panda",mood:"gentle",en:"Oh, Bobo. No, not that.",zh:"\u54CE\u5440\uFF0C\u6CE2\u6CE2\u3002\u4E0D\u662F\u90A3\u4E2A\u3002"},{id:"f.panda.hmm",who:"panda",mood:"question",en:"Let me think\u2026 Something is missing.",zh:"\u55EF\u3002\u597D\u50CF\u5C11\u4E86\u4EC0\u4E48\u3002"},{id:"f.panda.yum",who:"panda",mood:"warm",en:"Oh my. That is very, very good.",zh:"\u55EF\u3002\u771F\u7684\u771F\u7684\u5F88\u597D\u5403\u3002"},{id:"f.panda.thanks",who:"panda",mood:"gentle",en:"Thank you, kind chef.",zh:"\u8C22\u8C22\u4F60\uFF0C\u597D\u5FC3\u7684\u5C0F\u53A8\u5E08\u3002"},{id:"f.cat.hello",who:"cat",mood:"warm",en:"Meow! I'm Kitty. How do you do?",zh:"\u55B5\uFF01\u6211\u662F\u5C0F\u732B\u3002\u4F60\u597D\u5440\uFF01"},{id:"f.cat.wish.noodles",who:"cat",mood:"warm",en:"Fish noodles would be purr-fect!",zh:"\u9C7C\u6C64\u9762\uFF0C\u55B5\uFF0C\u6700\u5408\u6211\u5FC3\u610F\uFF01"},{id:"f.cat.wish.pizza",who:"cat",mood:"warm",en:"A little pizza, please. Meow!",zh:"\u6211\u60F3\u5403\u4E00\u5C0F\u5757\u62AB\u8428\u3002\u55B5\uFF01"},{id:"f.cat.wish.tomatoNoodles",who:"cat",mood:"warm",en:"Tomato noodles, please! How lovely!",zh:"\u6211\u60F3\u5403\u756A\u8304\u9E21\u86CB\u9762\uFF01\u771F\u4E0D\u9519\uFF01"},{id:"f.cat.nosilly",who:"cat",mood:"silly",en:"Meow! Certainly not, Bobo!",zh:"\u55B5\uFF01\u5F53\u7136\u4E0D\u662F\u5566\uFF0C\u6CE2\u6CE2\uFF01"},{id:"f.cat.hmm",who:"cat",mood:"question",en:"Oh dear, not quite purr-fect yet.",zh:"\u55B5\u2026\u2026\u8FD8\u5DEE\u4E00\u70B9\u70B9\u3002"},{id:"f.cat.yum",who:"cat",mood:"excited",en:"Purr! It's purr-fect!",zh:"\u55B5\u545C\uFF01\u592A\u5B8C\u7F8E\u5566\uFF01"},{id:"f.cat.thanks",who:"cat",mood:"warm",en:"Thank you, dear chef!",zh:"\u8C22\u8C22\u4F60\uFF0C\u4EB2\u7231\u7684\u5C0F\u53A8\u5E08\uFF01"},{id:"f.bear.hello",who:"bear",mood:"warm",en:"Hello there! I'm Bear. My tummy is rumbling!",zh:"\u4F60\u597D\u5440\uFF01\u6211\u662F\u5C0F\u718A\u3002\u6211\u7684\u809A\u5B50\u5495\u5495\u53EB\uFF01"},{id:"f.bear.wish.pancakes",who:"bear",mood:"warm",en:"Honey pancakes, please! I love honey!",zh:"\u6211\u60F3\u5403\u8702\u871C\u677E\u997C\uFF01\u6211\u6700\u7231\u8702\u871C\uFF01"},{id:"f.bear.wish.rice",who:"bear",mood:"warm",en:"A big bowl of egg fried rice, please!",zh:"\u6211\u60F3\u5403\u4E00\u5927\u7897\u86CB\u7092\u996D\uFF01"},{id:"f.bear.wish.cornSoup",who:"bear",mood:"warm",en:"Corn soup, please. Warm and sweet.",zh:"\u6211\u60F3\u559D\u7389\u7C73\u6D53\u6C64\u3002\u6696\u6696\u7684\uFF0C\u751C\u751C\u7684\u3002"},{id:"f.bear.nosilly",who:"bear",mood:"silly",en:"Ho ho! No, Bobo, not that!",zh:"\u5475\u5475\uFF01\u4E0D\u5BF9\uFF0C\u6CE2\u6CE2\uFF0C\u4E0D\u662F\u90A3\u4E2A\uFF01"},{id:"f.bear.hmm",who:"bear",mood:"question",en:"Not bad\u2026 but it needs something.",zh:"\u55EF\u3002\u4E0D\u9519\u2026\u2026\u4F46\u8FD8\u5C11\u4E00\u70B9\u4E1C\u897F\u3002"},{id:"f.bear.yum",who:"bear",mood:"excited",en:"Oh yes! Now that is yummy!",zh:"\u55EF\uFF01\u8FD9\u4E0B\u771F\u597D\u5403\uFF01"},{id:"f.bear.thanks",who:"bear",mood:"warm",en:"Thank you! Big bear hug!",zh:"\u8C22\u8C22\u4F60\uFF01\u6765\u4E2A\u5927\u5927\u7684\u718A\u62B1\uFF01"},{id:"f.fox.hello",who:"fox",mood:"excited",en:"Hi! I'm Fox! Something smells good in here!",zh:"\u55E8\uFF01\u6211\u662F\u5C0F\u72D0\u72F8\uFF01\u8FD9\u91CC\u597D\u9999\u5440\uFF01"},{id:"f.fox.wish.stew",who:"fox",mood:"excited",en:"Veggie stew, please! I'm starving!",zh:"\u6211\u8981\u852C\u83DC\u7096\u9505\uFF01\u6211\u997F\u574F\u5566\uFF01"},{id:"f.fox.wish.pizza",who:"fox",mood:"excited",en:"Pizza, please! Quick, quick!",zh:"\u6211\u8981\u62AB\u8428\uFF01\u5FEB\u5FEB\u5FEB\uFF01"},{id:"f.fox.wish.noodles",who:"fox",mood:"excited",en:"Fish noodles, please! Slurp!",zh:"\u6211\u8981\u9C7C\u6C64\u9762\uFF01\u5438\u6E9C\u5438\u6E9C\uFF01"},{id:"f.fox.nosilly",who:"fox",mood:"silly",en:"Ha! Nice try, Bobo. No!",zh:"\u54C8\uFF01\u731C\u5F97\u4E0D\u5BF9\u54E6\uFF0C\u6CE2\u6CE2\uFF01"},{id:"f.fox.hmm",who:"fox",mood:"question",en:"Aha! I know! Something is missing.",zh:"\u55EF\uFF01\u6211\u77E5\u9053\uFF01\u5C11\u4E86\u4E00\u6837\u4E1C\u897F\u3002"},{id:"f.fox.yum",who:"fox",mood:"excited",en:"Yes! That's it! Yummy!",zh:"\u5BF9\u5566\uFF01\u5C31\u662F\u8FD9\u4E2A\u5473\u9053\uFF01\u597D\u5403\uFF01"},{id:"f.fox.thanks",who:"fox",mood:"excited",en:"Thanks, clever chef!",zh:"\u8C22\u8C22\u4F60\uFF0C\u806A\u660E\u7684\u5C0F\u53A8\u5E08\uFF01"},{id:"f.frog.hello",who:"frog",mood:"silly",en:"Ribbit! I'm Froggy! I hopped all the way here!",zh:"\u5471\u5471\uFF01\u6211\u662F\u5C0F\u9752\u86D9\uFF01\u6211\u4E00\u8DEF\u8DF3\u8FC7\u6765\u7684\uFF01"},{id:"f.frog.wish.cornSoup",who:"frog",mood:"excited",en:"Corn soup, please! Ribbit!",zh:"\u6211\u8981\u7389\u7C73\u6D53\u6C64\uFF01\u5471\uFF01"},{id:"f.frog.wish.soup",who:"frog",mood:"excited",en:"Carrot soup, please! Hop hop!",zh:"\u6211\u8981\u80E1\u841D\u535C\u6C64\uFF01\u8DF3\u8DF3\uFF01"},{id:"f.frog.wish.rice",who:"frog",mood:"excited",en:"Egg fried rice, please! Ribbit ribbit!",zh:"\u6211\u8981\u86CB\u7092\u996D\uFF01\u5471\u5471\uFF01"},{id:"f.frog.nosilly",who:"frog",mood:"silly",en:"Ribbit! No, Bobo! Ha ha!",zh:"\u5471\uFF01\u4E0D\u5BF9\u5566\uFF0C\u6CE2\u6CE2\uFF01\u54C8\u54C8\uFF01"},{id:"f.frog.hmm",who:"frog",mood:"question",en:"Ribbit, ribbit. It needs a little more!",zh:"\u55EF\uFF0C\u5471\u3002\u8FD8\u8981\u52A0\u4E00\u70B9\u70B9\uFF01"},{id:"f.frog.yum",who:"frog",mood:"excited",en:"Ribbit! Yummy in my tummy!",zh:"\u5471\uFF01\u597D\u5403\u5230\u809A\u5B50\u91CC\u5566\uFF01"},{id:"f.frog.thanks",who:"frog",mood:"excited",en:"Thank you! Hop, hop, hooray!",zh:"\u8C22\u8C22\u4F60\uFF01\u8DF3\u4E00\u8DF3\uFF0C\u771F\u5F00\u5FC3\uFF01"},{id:"f.penguin.hello",who:"penguin",mood:"warm",en:"Hello! I'm Penguin. Pleased to meet you!",zh:"\u4F60\u597D\uFF01\u6211\u662F\u5C0F\u4F01\u9E45\u3002\u5F88\u9AD8\u5174\u8BA4\u8BC6\u4F60\uFF01"},{id:"f.penguin.wish.fruitSalad",who:"penguin",mood:"warm",en:"Fruit salad, please. Nice and cool!",zh:"\u6211\u60F3\u5403\u6C34\u679C\u6C99\u62C9\u3002\u51C9\u51C9\u7684\uFF01"},{id:"f.penguin.wish.smoothie",who:"penguin",mood:"warm",en:"A fruit smoothie, please! Brr, lovely!",zh:"\u6211\u60F3\u559D\u6C34\u679C\u5976\u6614\uFF01\u51B0\u51B0\u7684\uFF0C\u771F\u597D\uFF01"},{id:"f.penguin.wish.noodles",who:"penguin",mood:"warm",en:"Fish noodles, please! I love fish!",zh:"\u6211\u60F3\u5403\u9C7C\u6C64\u9762\uFF01\u6211\u6700\u7231\u5403\u9C7C\uFF01"},{id:"f.penguin.nosilly",who:"penguin",mood:"gentle",en:"No thank you, Bobo!",zh:"\u54CE\u5440\uFF01\u4E0D\u662F\u7684\uFF0C\u6CE2\u6CE2\uFF01"},{id:"f.penguin.hmm",who:"penguin",mood:"question",en:"Um\u2026 it needs a tiny little something.",zh:"\u55EF\uFF0C\u8FD8\u5C11\u4E00\u70B9\u70B9\u4E1C\u897F\u3002"},{id:"f.penguin.yum",who:"penguin",mood:"excited",en:"Oh! It's wonderful!",zh:"\u54C7\uFF01\u592A\u597D\u5403\u4E86\uFF01"},{id:"f.penguin.thanks",who:"penguin",mood:"warm",en:"Thank you very much!",zh:"\u975E\u5E38\u8C22\u8C22\u4F60\uFF01"},{id:"f.puppy.hello",who:"puppy",mood:"excited",en:"Woof woof! I'm Puppy! Is it dinner time?",zh:"\u6C6A\u6C6A\uFF01\u6211\u662F\u5C0F\u72D7\uFF01\u5F00\u996D\u4E86\u5417\uFF1F"},{id:"f.puppy.wish.toast",who:"puppy",mood:"excited",en:"Cheese toast, please! Woof woof!",zh:"\u6211\u8981\u5976\u916A\u5410\u53F8\uFF01\u6C6A\uFF01"},{id:"f.puppy.wish.rice",who:"puppy",mood:"excited",en:"Egg fried rice! Yes, yes, yes!",zh:"\u86CB\u7092\u996D\uFF01\u8981\u8981\u8981\uFF01"},{id:"f.puppy.wish.pizza",who:"puppy",mood:"excited",en:"Pizza, please! Woof woof woof!",zh:"\u6211\u8981\u62AB\u8428\uFF01\u6C6A\u6C6A\u6C6A\uFF01"},{id:"f.puppy.nosilly",who:"puppy",mood:"silly",en:"Woof woof! Not that, Bobo! Ha ha ha!",zh:"\u6C6A\uFF01\u4E0D\u5BF9\uFF0C\u6CE2\u6CE2\uFF01\u54C8\u54C8\u54C8\uFF01"},{id:"f.puppy.hmm",who:"puppy",mood:"question",en:"Sniff, sniff, sniff! Something is missing!",zh:"\u55EF\uFF01\u95FB\u4E00\u95FB\u3002\u5C11\u4E86\u70B9\u4EC0\u4E48\uFF01"},{id:"f.puppy.yum",who:"puppy",mood:"excited",en:"Woof woof! Yummy, yummy, yummy!",zh:"\u6C6A\uFF01\u597D\u5403\u597D\u5403\u597D\u5403\uFF01"},{id:"f.puppy.thanks",who:"puppy",mood:"excited",en:"Thank you! Woof woof! You're my best friend!",zh:"\u8C22\u8C22\u4F60\uFF01\u6C6A\uFF01\u4F60\u662F\u6211\u6700\u597D\u7684\u670B\u53CB\uFF01"},{id:"f.elephant.hello",who:"elephant",mood:"gentle",en:"Hello, little chef. I'm Ellie the elephant.",zh:"\u5C0F\u53A8\u5E08\u4F60\u597D\u3002\u6211\u662F\u5C0F\u8C61\u3002"},{id:"f.elephant.wish.mushroomRice",who:"elephant",mood:"gentle",en:"Mushroom rice, please. A big bowl.",zh:"\u6211\u60F3\u5403\u8611\u83C7\u996D\u3002\u8981\u4E00\u5927\u7897\u3002"},{id:"f.elephant.wish.pancakes",who:"elephant",mood:"gentle",en:"Honey pancakes, please. So soft.",zh:"\u6211\u60F3\u5403\u8702\u871C\u677E\u997C\u3002\u8F6F\u8F6F\u7684\u3002"},{id:"f.elephant.wish.soup",who:"elephant",mood:"gentle",en:"Carrot soup, please. I will sip it slowly.",zh:"\u6211\u60F3\u559D\u80E1\u841D\u535C\u6C64\u3002\u6211\u8981\u6162\u6162\u5730\u559D\u3002"},{id:"f.elephant.nosilly",who:"elephant",mood:"gentle",en:"Oh dear, Bobo. No, no.",zh:"\u54CE\u5440\uFF0C\u6CE2\u6CE2\uFF0C\u4E0D\u662F\u4E0D\u662F\u3002"},{id:"f.elephant.hmm",who:"elephant",mood:"question",en:"Oh\u2026 nearly. It needs a little more.",zh:"\u55EF\u3002\u5FEB\u597D\u4E86\u3002\u8FD8\u8981\u52A0\u4E00\u70B9\u3002"},{id:"f.elephant.yum",who:"elephant",mood:"warm",en:"Ahh. That is lovely.",zh:"\u554A\u3002\u771F\u597D\u5403\u3002"},{id:"f.elephant.thanks",who:"elephant",mood:"gentle",en:"Thank you. You are very kind.",zh:"\u8C22\u8C22\u4F60\u3002\u4F60\u771F\u597D\u3002"},{id:"f.unicorn.hello",who:"unicorn",mood:"warm",en:"Hello! I'm Unicorn! I flew here on a rainbow!",zh:"\u4F60\u597D\uFF01\u6211\u662F\u72EC\u89D2\u517D\uFF01\u6211\u4E58\u7740\u5F69\u8679\u98DE\u6765\u7684\uFF01"},{id:"f.unicorn.wish.tomatoNoodles",who:"unicorn",mood:"warm",en:"Tomato noodles, please! With sparkles!",zh:"\u6211\u60F3\u5403\u756A\u8304\u9E21\u86CB\u9762\uFF01\u8981\u4EAE\u6676\u6676\u7684\uFF01"},{id:"f.unicorn.wish.smoothie",who:"unicorn",mood:"warm",en:"A fruit smoothie, please! Pink like a sunset!",zh:"\u6211\u60F3\u559D\u6C34\u679C\u5976\u6614\uFF01\u7C89\u7EA2\u8272\u7684\uFF0C\u50CF\u665A\u971E\uFF01"},{id:"f.unicorn.wish.pancakes",who:"unicorn",mood:"warm",en:"Honey pancakes, please! Sweet as a dream!",zh:"\u6211\u60F3\u5403\u8702\u871C\u677E\u997C\uFF01\u50CF\u68A6\u4E00\u6837\u751C\uFF01"},{id:"f.unicorn.nosilly",who:"unicorn",mood:"silly",en:"Oh, Bobo! That's so silly!",zh:"\u54CE\u5440\uFF0C\u6CE2\u6CE2\uFF01\u4F60\u592A\u9017\u5566\uFF01"},{id:"f.unicorn.hmm",who:"unicorn",mood:"question",en:"Almost\u2026 it needs one more bit of magic.",zh:"\u55EF\u3002\u8FD8\u5DEE\u4E00\u70B9\u70B9\u9B54\u6CD5\u3002"},{id:"f.unicorn.yum",who:"unicorn",mood:"excited",en:"Ooh! It tastes like a rainbow!",zh:"\u54C7\uFF01\u5C1D\u8D77\u6765\u50CF\u5F69\u8679\uFF01"},{id:"f.unicorn.thanks",who:"unicorn",mood:"warm",en:"Thank you! You're magical!",zh:"\u8C22\u8C22\u4F60\uFF01\u4F60\u771F\u795E\u5947\uFF01"}]};var fe=n=>document.getElementById(n),Qn=(n,e,t)=>{let i=document.createElement(n);return e&&(i.className=e),t!=null&&(i.innerHTML=t),i},Vr=(n,e="")=>`<svg class="${e}"><use href="#i-${n}"/></svg>`,Le=n=>(df[W.lang]||df.en)[n]??df.en[n]??n,Xr=n=>n?n[W.lang]||n.en:"",f0=Object.fromEntries(b1.lines.map(n=>[n.id,n])),S1=n=>{let e=f0[n];return e?e[W.lang]||e.en:""},Pi={food:n=>tr("food:"+n,()=>wf(n),{size:160,yaw:.5,pitch:.5}),dish:n=>tr("dish:"+n,()=>Sf(n),{size:220,yaw:.4,pitch:.62}),friend:n=>tr("friend:"+n,()=>{let e=Ef(n);return e.root.position.set(0,0,0),e.update(.016,0),e.root},{size:220,yaw:.25,pitch:.1}),hat:n=>tr("hat:"+n,()=>vc(n),{size:180,yaw:.4,pitch:.3}),pot:n=>tr("pot:"+n.id,()=>{let e=Ha(n.c);return e.empty(),e.spoon.visible=!1,e.group},{size:180,yaw:.4,pitch:.45}),toy:n=>tr("toy:"+n,()=>qa(n),{size:180,yaw:.5,pitch:.3})},Pc=[],u0=new D,Ac={};function Lf(n,e,t={}){let i={node:n,at:e,dx:0,dy:0,center:!0,head:0,side:1,top:6,...t};return Pc.push(i),E1(i),i}function Rc(n){for(let e=Pc.length-1;e>=0;e--)Pc[e].node===n&&Pc.splice(e,1)}function E1(n){n.at(u0),Mo(u0,Ac);let e=n.node.offsetWidth,t=n.node.offsetHeight,i,s;if(n.head){let r=af(u0)*n.head;i=Ac.x+n.side*(r*.78+e*.5)-e/2,s=Ac.y-r*.95-t*.62,s<n.top&&(i+=n.side*Math.min(r*.5,n.top-s))}else i=Ac.x+n.dx*e-(n.center?e/2:0),s=Ac.y+n.dy*t-(n.center?t/2:0);i=Math.max(6,Math.min(X.w-e-6,i)),s=Math.max(n.top,Math.min(X.h-t-6,s)),n.node.style.transform=`translate(${i.toFixed(1)}px, ${s.toFixed(1)}px)`}function tE(){if(fe("hud").hidden)return 6;let e=fe("track").getBoundingClientRect();return Math.max(6,e.bottom+e.height*.42)}function M1(n,e,t=1400){let i=0,s=()=>{clearTimeout(i),i=0,n.classList.remove("holding")};n.addEventListener("pointerdown",r=>{r.button>0||(s(),n.classList.add("holding"),i=setTimeout(()=>{s(),e()},t))});for(let r of["pointerup","pointerleave","pointercancel"])n.addEventListener(r,s);n.addEventListener("keydown",r=>{(r.key==="Enter"||r.key===" ")&&(r.preventDefault(),e())}),n.addEventListener("contextmenu",r=>r.preventDefault())}var Wr=(n,e)=>{let t=0;n.addEventListener("click",i=>{let s=performance.now();s-t<350||(t=s,e(i))})},w1=0,Df=null,Cc="friends",En={},oe={init(n){En=n,fe("track").innerHTML=ff.map(e=>`<li data-step="${e}">${Vr(e)}<b></b></li>`).join(""),fe("jarStars").innerHTML=Array.from({length:Zi},()=>`<i>${Vr("star")}</i>`).join(""),Wr(fe("btnPlay"),()=>n.play()),Wr(fe("btnBook"),()=>{pe.unlock(),pe.fx.tap(),oe.book.open()}),Wr(fe("btnLang"),()=>{pe.unlock(),pe.fx.tap(),n.lang(W.lang==="en"?"zh":"en")}),Wr(fe("btnHome"),()=>{pe.fx.tap(),n.home()}),Wr(fe("bookClose"),()=>{pe.fx.tap(),oe.book.close()}),Wr(fe("grownClose"),()=>{pe.fx.tap(),oe.grown.close()}),Wr(fe("btnSleepHome"),()=>{pe.fx.tap(),n.home()}),M1(fe("btnGrown"),()=>{pe.unlock(),oe.grown.open()}),M1(fe("btnAwake"),()=>n.awake()),fe("book").addEventListener("click",e=>{e.target===fe("book")&&oe.book.close()}),fe("grown").addEventListener("click",e=>{e.target===fe("grown")&&oe.grown.close()}),Wr(fe("card"),()=>n.peek&&n.peek()),document.addEventListener("keydown",e=>{e.key==="Escape"&&(oe.book.close(),oe.grown.close())}),oe.lang()},lang(){document.documentElement.lang=W.lang,document.title=Le("title"),fe("logoText").textContent=Le("title"),fe("logoSub").textContent=Le("sub"),fe("playText").textContent=Le("play"),fe("bookText").textContent=Le("book"),fe("grownText").textContent=Le("gHold"),fe("btnLang").textContent=W.lang==="en"?"\u4E2D\u6587":"English",fe("loadTitle").textContent=Le("title"),fe("gTitle").textContent=Le("gTitle"),fe("sleepyTitle").textContent=Le("sleepyTitle"),fe("sleepyText").textContent=Le("sleepy"),fe("awakeText").textContent=Le("grownHold"),fe("btnHome").setAttribute("aria-label",Le("home")),fe("bookClose").setAttribute("aria-label",Le("gClose")),fe("grownClose").setAttribute("aria-label",Le("gClose")),fe("btnYes").setAttribute("aria-label",Le("yes")),fe("btnNo").setAttribute("aria-label",Le("no")),fe("btnSleepHome").setAttribute("aria-label",Le("home")),fe("jar").setAttribute("aria-label",`${Math.min(Zi,W.jar)} / ${Zi}`);for(let n of fe("track").children){let e=n.dataset.step;n.querySelector("b").textContent=Le("steps")[e],n.setAttribute("aria-label",Le("steps")[e])}fe("book").hidden||oe.book.render(),fe("grown").hidden||oe.grown.render()},orient(n){document.body.classList.toggle("port",n),document.body.classList.toggle("land",!n)},update(){for(let n of Pc)E1(n)},loader:{progress(n,e){fe("barFill").style.width=`${Math.round(4+n*96)}%`,e&&(fe("loadMsg").textContent=e)},done(){fe("loader").classList.add("gone"),setTimeout(()=>{fe("loader").hidden=!0},700)},fail(n,e){let t=fe("loader");t.hidden=!1,t.classList.remove("gone"),t.classList.add("fail"),fe("loadMsg").innerHTML="",fe("loadMsg").append(n,document.createElement("br"),e)},clear(){let n=fe("loader");n.classList.remove("fail"),n.classList.add("gone"),n.hidden=!0}},fade(n){return fe("fade").classList.toggle("on",n),new Promise(e=>setTimeout(e,520))},title(n){fe("title").hidden=!n,fe("hud").hidden=n,n&&(fe("lvlN").textContent=W.stars,fe("lvl").hidden=W.stars<1,fe("lvl").setAttribute("aria-label",`${Le("level")} ${Ax()}, ${W.stars}`))},hud(n){fe("hud").hidden=!n},track(n){[...fe("track").children].forEach((e,t)=>{e.classList.toggle("on",t===n),e.classList.toggle("done",t<n)})},jar(n){let e=Math.min(Zi,W.jar);[...fe("jarStars").children].forEach((t,i)=>t.classList.toggle("on",i<e)),fe("jar").classList.toggle("full",W.jar>=Zi),fe("jar").setAttribute("aria-label",`${e} / ${Zi}`),n&&(fe("jar").classList.remove("pop"),fe("jar").offsetWidth,fe("jar").classList.add("pop"))},jarPoint(){let n=fe("jar").getBoundingClientRect();return{x:n.left+n.width/2,y:n.top+n.height*.6}},caption(n,e){let t=++w1;return!W.captions||!e?(fe("caption").hidden=!0,t):(fe("capWho").textContent=n||"",fe("capText").textContent=e,fe("caption").hidden=!1,t)},captionOff(n){n===w1&&(fe("caption").hidden=!0)},card:{show(n,e){fe("cardDish").src=Pi.dish(n),fe("cardDish").alt=Xr(Eo.find(t=>t.id===n)),fe("cardNeeds").innerHTML="";for(let t of e){let i=Qn("div","need",`<img alt="${Xr(Ur[t])}" src="${Pi.food(t)}"><i>${Vr("check")}</i>`);i.dataset.food=t,fe("cardNeeds").append(i)}fe("card").classList.remove("flip"),fe("card").hidden=!1},tick(n){let e=fe("cardNeeds").querySelector(`[data-food="${n}"]:not(.ok)`);e&&e.classList.add("ok")},flash(n){let e=fe("cardNeeds").querySelector(`[data-food="${n}"]:not(.ok)`);e&&(e.classList.remove("flash"),e.offsetWidth,e.classList.add("flash"))},flip(n){fe("card").classList.toggle("flip",n)},get flipped(){return fe("card").classList.contains("flip")},hide(){fe("card").hidden=!0}},bubble(n,e,t,i=!1){let s=fe(n===2?"bubble2":"bubble"),r=fe(n===2?"bubble2Img":"bubbleImg");r.src=e,s.querySelector(".x")?.remove(),i&&s.insertAdjacentHTML("beforeend",Vr("cross","x")),s.hidden=!1,s.style.animation="none",s.offsetWidth,s.style.animation="",Rc(s),Lf(s,t.at,{head:t.r,side:n===2?-1:1,top:tE()})},bubbleOff(n){let e=fe(n===2?"bubble2":"bubble");e.hidden=!0,Rc(e)},yesNo(n){return new Promise(e=>{let t=fe("yn"),i=fe("btnYes"),s=fe("btnNo");i.classList.toggle("pulse",n===!0),s.classList.toggle("pulse",n===!1),t.hidden=!1;let r=o=>{i.onpointerdown=s.onpointerdown=i.onclick=s.onclick=null,t.hidden=!0,oe.yesNoCancel=null,e(o)};i.onpointerdown=o=>{o.button||r(!0)},s.onpointerdown=o=>{o.button||r(!1)},i.onclick=()=>r(!0),s.onclick=()=>r(!1),oe.yesNoCancel=()=>{i.onpointerdown=s.onpointerdown=i.onclick=s.onclick=null,t.hidden=!0}})},yesNoCancel:null,notes(n){fe("notes").innerHTML=n.map(e=>`<i class="${e<0?"gap":""}"></i>`).join(""),fe("notes").hidden=!1},noteOn(n){let e=fe("notes").children[n];e&&e.classList.add("on")},notesOff(){fe("notes").hidden=!0},count(n,e){let t=fe("count");t.textContent=n,t.hidden=!1,t.style.animation="none",t.offsetWidth,t.style.animation="",Rc(t),Lf(t,e,{dy:-.9})},countOff(){fe("count").hidden=!0,Rc(fe("count"))},banner(n){let e=fe("banner");fe("bannerText").textContent=n,e.hidden=!1,e.style.animation="none",e.offsetWidth,e.style.animation=""},bannerOff(){fe("banner").hidden=!0},next(n){return new Promise(e=>{let t=fe("btnNext");fe("nextText").textContent=n,t.hidden=!1;let i=()=>{t.onclick=null,t.hidden=!0,oe.nextCancel=null,e()};t.onclick=i,oe.nextCancel=()=>{t.onclick=null,t.hidden=!0}})},nextCancel:null,hand(n,e=!1){let t=fe("hand");if(Df&&(Rc(t),Df=null),!n){t.hidden=!0;return}if(t.hidden=!1,t.classList.toggle("circle",e),e){let i=performance.now();Df=Lf(t,s=>{n(s);let r=(performance.now()-i)/1e3*3.2;s.x+=Math.cos(r)*.2,s.z+=Math.sin(r)*.2},{dx:.3,dy:.35})}else Df=Lf(t,n,{dx:.3,dy:.4})},flyStar(n,e,t=0){return new Promise(i=>{let s=Qn("div","flystar",Vr("star"));fe("fly").append(s);let r=oe.jarPoint(),o=(n+r.x)/2+(Math.random()-.5)*120,a=Math.min(e,r.y)-90-Math.random()*60,l=s.animate([{transform:`translate(${n}px, ${e}px) scale(.2) rotate(0deg)`,offset:0},{transform:`translate(${n}px, ${e-30}px) scale(1.5) rotate(90deg)`,offset:.25},{transform:`translate(${o}px, ${a}px) scale(1.2) rotate(250deg)`,offset:.62},{transform:`translate(${r.x}px, ${r.y}px) scale(.5) rotate(360deg)`,offset:1}],{duration:950,delay:t*1e3,easing:"ease-in-out",fill:"both"}),c=()=>{s.remove(),i()};l.onfinish=c,l.oncancel=c,setTimeout(c,950+t*1e3+400)})},clearOrder(){oe.card.hide(),oe.bubbleOff(1),oe.bubbleOff(2),oe.notesOff(),oe.countOff(),oe.bannerOff(),oe.hand(null),oe.yesNoCancel&&oe.yesNoCancel(),oe.nextCancel&&oe.nextCancel(),fe("caption").hidden=!0,fe("fly").innerHTML="",fe("stirpad").hidden=!0},sleepy(n){fe("sleepy").hidden=!n},book:{open(n){n&&(Cc=n),fe("book").hidden=!1,oe.book.render(),En.pause&&En.pause(!0)},close(){fe("book").hidden||(fe("book").hidden=!0,En.pause&&En.pause(!1))},render(){let n=[["friends",Le("tabFriends")],["dishes",Le("tabDishes")],["things",Le("tabThings")]];fe("tabs").innerHTML="";for(let[s,r]of n){let o=Qn("button","",r);o.type="button",o.setAttribute("role","tab"),o.setAttribute("aria-selected",s===Cc),o.onclick=()=>{pe.fx.tap(),Cc=s,oe.book.render()},fe("tabs").append(o)}let e=fe("bookBody");e.innerHTML="",e.scrollTop=0;let t=(s,r)=>`<span class="marks ${r==="star"?"stars":""}">${[0,1,2].map(o=>Vr(r,o<s?"on":"")).join("")}</span>`,i=(s,r,o,a="",l="div")=>{let c=Qn(l,"cell"+(o?"":" locked"),`<img alt="" src="${r}">${o?"":Vr("lock","lock")}<span>${o?Xr(s):Le("locked")}</span>${o?a:""}`);return l==="button"&&(c.type="button"),c};if(Cc==="friends"){let s=sr(),r=Qn("div","grid");for(let o of Fr)r.append(i(o,Pi.friend(o.id),s.includes(o.id),t(Ex(o.id),"heart")));e.append(r)}else if(Cc==="dishes"){let s=pf(),r=Qn("div","grid");for(let o of Eo)r.append(i(o,Pi.dish(o.id),s.includes(o.id),t(Tx(o.id),"star")));e.append(r)}else{let s=(r,o,a,l,c,h)=>{e.append(Qn("p","sub",r));let u=Qn("div","grid");for(let f of o){let d=a(f.id),p=i(f,l(f),d,"",h&&d?"button":"div");c&&c(f.id)&&p.classList.add("sel"),h&&d&&(p.onclick=()=>{pe.fx.pop(),h(f.id),oe.book.render()}),u.append(p)}e.append(u)};s(Le("hats"),xx,r=>W.hats.includes(r),r=>Pi.hat(r.id),r=>W.hat===r,r=>{W.hat=W.hat===r&&r!=="chef"?"chef":r,Ci(),En.wear&&En.wear("hat")}),s(Le("pots"),Or,r=>W.pots.includes(r),r=>Pi.pot(r),r=>W.pot===r,r=>{W.pot=r,Ci(),En.wear&&En.wear("pot")}),s(Le("toys"),yx,r=>W.toys.includes(r),r=>Pi.toy(r.id),null,null)}}},grown:{open(){fe("grown").hidden=!1,oe.grown.render(),En.pause&&En.pause(!0)},close(){fe("grown").hidden||(fe("grown").hidden=!0,En.pause&&En.pause(!1))},render(){fe("gTitle").textContent=Le("gTitle");let n=fe("grownBody");n.innerHTML="";let e=(h,u,f)=>{let d=Qn(h,u);return f!=null&&(d.textContent=f),n.append(d),d};e("p","",Le("gIntro"));let t=e("div","steps");Le("gRows").forEach((h,u)=>{let f=Qn("div","steprow",`<div class="ic">${Vr(ff[u])}</div><div><small></small><b></b><span></span></div><div><small></small><span></span></div>`),[d,p]=f.querySelectorAll("div:not(.ic)");d.querySelector("small").textContent=Le("gPlay"),d.querySelector("b").textContent=Le("steps")[ff[u]],d.querySelector("span").textContent=h[0],p.querySelector("small").textContent=Le("gIdea"),p.querySelector("span").textContent=h[1],t.append(f)}),e("h3","",Le("gTalkTitle"));let i=e("ul","talk");for(let h of Le("gTalk")){let u=Qn("li");u.textContent=h,i.append(u)}e("h3","",Le("gProgress"));let s=e("div","stats");for(let h of[`${W.orders} ${Le("gDishes")}`,`${sr().length}/${Fr.length} ${Le("tabFriends")}`,`${pf().length}/${Eo.length} ${Le("tabDishes")}`,`${W.town}/${Ao}`]){let u=Qn("span");u.textContent=h,s.append(u)}e("h3","",Le("gSettings"));let r=(h,u,f,d)=>{let p=e("div","set"),x=Qn("span");x.textContent=h,p.append(x);let m=Qn("div","seg");for(let[g,_]of u){let v=Qn("button");v.type="button",v.textContent=_,v.setAttribute("aria-pressed",g===f),v.onclick=()=>{pe.fx.tap(),d(g),Ci(),oe.grown.render()},m.append(v)}return p.append(m),p},o=[[!0,Le("on")],[!1,Le("off")]];r(Le("gLang"),[["en","English"],["zh","\u4E2D\u6587"]],W.lang,h=>En.lang(h)),r(Le("gVoice"),o,W.voice,h=>{W.voice=h,pe.setVoice(h)}),r(Le("gMusic"),o,W.music,h=>{W.music=h,pe.setMusic(h)}),r(Le("gCaptions"),o,W.captions,h=>{W.captions=h}),r(Le("gLimit"),[[0,Le("gLimitOff")],[10,"10"],[15,"15"],[20,"20"],[30,"30"]],W.limit,h=>{W.limit=h,En.limit&&En.limit()}),e("p","note",Le("gLimitNote")),r(Le("gQuality"),[["auto",Le("gAuto")],["low",Le("gLow")],["high",Le("gHigh")]],W.quality,h=>{W.quality=h,En.quality&&En.quality()});let a=e("div","set"),l=Qn("span");l.textContent=Le("gReset"),a.append(l);let c=Qn("button","danger");c.type="button",c.textContent=Le("gReset"),c.onclick=()=>{if(!c.classList.contains("sure")){c.classList.add("sure"),c.textContent=Le("gResetYes"),l.textContent=Le("gResetAsk");return}Sx(),En.resetAll&&En.resetAll(),oe.grown.close()},a.append(c),window.customElements&&customElements.get("claude-share")&&(e("h3","",Le("gShare")),n.append(document.createElement("claude-share"))),e("h3","",Le("gCredits")),e("p","note",Le("credits"))}}};var Ht={wallZ:-3.05,floorY:-1,backEdge:-.42,frontEdge:1.05,sill:.52,winTop:2.95,ceil:3.7};function T1(){let n={group:new gt,heat:0,party:0,wave:0,bulbs:[],lamps:[],t:0},e=R=>(n.group.add(R),R),t=new tn({map:zr("oak",2.6,.8),normalMap:zr("oakN",2.6,.8),roughnessMap:zr("oakArm",2.6,.8),roughness:.95,clearcoat:.22,clearcoatRoughness:.42,normalScale:new ae(.6,.6)}),i=e(z(new pn(5.6,.09,1.5,4,.035),t,{y:-.045,z:(Ht.backEdge+Ht.frontEdge)/2,shadow:!1,receive:!0}));i.name="counter";let s=O.gloss(3112838,{rough:.45,coat:.5,coatRough:.3});e(z(U.box(5.5,.95,1.36),s,{y:-.56,z:(Ht.backEdge+Ht.frontEdge)/2,shadow:!1,receive:!0}));for(let R=0;R<5;R++){let P=(R-2)*1.08;e(z(new pn(.96,.74,.04,2,.03),O.gloss(3838618,{rough:.4,coat:.5}),{x:P,y:-.55,z:Ht.frontEdge-.03,shadow:!1})),e(z(U.ball(.03),O.metal(14725200,.3),{x:P+.36,y:-.36,z:Ht.frontEdge+.01,shadow:!1}))}n.hob=e(Fe([],{name:"hob"})),n.hob.add(z(U.cyl(.47,.47,.012,48),O.gloss(1381916,{rough:.12,coat:1,coatRough:.05}),{y:.006,shadow:!1,receive:!0})),n.ringMat=new Zt({color:0}),n.hob.add(z(new ma(.3,.345,64),n.ringMat,{y:.0135,rx:-Math.PI/2,shadow:!1})),n.ring2Mat=new Zt({color:0}),n.hob.add(z(new ma(.385,.4,64),n.ring2Mat,{y:.0135,rx:-Math.PI/2,shadow:!1}));let r=new vi({map:zr("parquet",5,3),roughness:.55,color:14201994});e(z(new oi(9,5.2),r,{y:Ht.floorY,z:-.8,rx:-Math.PI/2,shadow:!1,receive:!0}));let o=new vi({color:15915448,roughness:.9,normalMap:zr("plasterN",5,2),normalScale:new ae(.5,.5)}),a=O.gloss(16511456,{rough:.4,coat:.4,coatRough:.3}),l=Ht.wallZ,c=8,h=64,u=["#fdf3e1","#fdf3e1","#fbeed8","#fff7ea","#fdf3e1","#bfe6dc","#fdf3e1","#ffd9c2","#fbeed8","#9fd8cf"],f=7,d=()=>(f=f*16807%2147483647)/2147483647,p=ir(c*h,c*h,R=>{R.fillStyle="#c9b79c",R.fillRect(0,0,c*h,c*h);for(let P=0;P<c;P++)for(let F=0;F<c;F++)R.fillStyle=u[Math.floor(d()*u.length)],R.fillRect(P*h+2,F*h+2,h-4,h-4)},{repeat:!0,aniso:8}),x=cf(c*h,c*h,R=>{R.fillStyle="#000",R.fillRect(0,0,c*h,c*h);for(let P=0;P<c;P++)for(let F=0;F<c;F++)for(let H=0;H<5;H++){let B=90+H*40;R.fillStyle=`rgb(${B},${B},${B})`,R.fillRect(P*h+2+H,F*h+2+H,h-4-H*2,h-4-H*2)}},2.2,{repeat:!0});p.repeat.set(6,1),x.repeat.set(6,1);let m=new tn({map:p,normalMap:x,roughness:.32,clearcoat:.7,clearcoatRoughness:.12});e(z(U.box(9,Ht.sill-Ht.floorY,.2),[o,o,o,o,m,o],{y:(Ht.sill+Ht.floorY)/2,z:l-.05,shadow:!1,receive:!0})),e(z(U.box(9,Ht.ceil-Ht.winTop,.2),o,{y:(Ht.ceil+Ht.winTop)/2,z:l-.05,shadow:!1,receive:!0})),e(z(U.box(9,6,.2),new vi({color:15915448,roughness:.9}),{y:Ht.ceil+3,z:l-.05,shadow:!1})),e(z(U.box(7.6,.07,.34),a,{y:Ht.sill,z:l+.1,receive:!0})),e(z(U.box(7.6,.14,.16),a,{y:Ht.winTop,z:l+.02})),e(z(U.box(7.6,.05,.08),a,{y:2.3,z:l}));for(let R of[-3.75,-2.85,-.95,.95,2.85,3.75])e(z(U.box(.1,Ht.winTop-Ht.sill,.12),a,{x:R,y:(Ht.winTop+Ht.sill)/2,z:l}));e(z(new oi(7.6,Ht.winTop-Ht.sill),O.glass(13623551,.07),{y:(Ht.winTop+Ht.sill)/2,z:l-.02,shadow:!1}));let g=O.matte(11565637,.6),_=O.metal(14198856,.4),v=(R,P,F,H,B=.22,Q=.08)=>Fe([z(U.cyl(Q,Q,B,20),O.glass(15267583,.28),{y:B/2,shadow:!1}),z(U.cyl(Q*.86,Q*.86,B*.62,16),O.matte(H,.7),{y:B*.33,shadow:!1}),z(U.cyl(Q*1.04,Q*1.04,.03,20),_,{y:B+.015})],{x:R,y:P,z:F}),y=(R,P,F,H=1)=>{let B=Fe([z(U.cyl(.1,.075,.15,18),O.gloss(15302746,{rough:.6,coat:.2}),{y:.075})],{x:R,y:P,z:F,s:H});for(let Q=0;Q<9;Q++){let Z=Q*2.4,ee=.05+Q%3*.035;B.add(z(U.ball(.075,.04,.05,12),O.skin(Q%2?4169034:5748828,{rough:.6}),{x:Math.cos(Z)*ee,y:.2+Q%4*.045,z:Math.sin(Z)*ee,ry:-Z,rz:.5}))}return B},S=(R,P,F,H,B=.26,Q=.05)=>z(U.box(Q,B,.18),O.matte(H,.7),{x:R,y:P+B/2,z:F,rz:(Math.random()-.5)*.06});for(let R of[-1,1]){let P=R*3.05,F=Fe([],{x:P,z:l+.42});F.add(z(U.box(1,3.3,.08),O.matte(15256224,.8),{y:.65,z:-.2,shadow:!1,receive:!0}));for(let B of[.52,1.28,2.04])F.add(z(U.box(1,.045,.42),g,{y:B,receive:!0}));for(let B of[-.5,.5])F.add(z(U.box(.05,3.3,.42),g,{x:B,y:.65}));let H=R<0?[16743787,16765286,10146170,16032704]:[9358054,16758531,15167313,12115567];F.add(v(-.3,.545,0,H[0]),v(-.08,.545,.02,H[1],.28),v(.16,.545,0,H[2],.18,.09),y(.34,.545,0,1.1)),F.add(S(-.36,1.305,0,13715803),S(-.3,1.305,0,4030118,.3),S(-.235,1.305,0,15576649,.24),S(-.17,1.305,0,6726018,.28,.06)),F.add(v(.08,1.305,0,H[3],.2),y(.32,1.305,0,.9)),F.add(y(-.28,2.065,0,1.25),v(.02,2.065,0,H[1],.24,.1),v(.28,2.065,0,H[0],.16)),e(F)}let M=U.lathe([[.035,.2],[.06,.19],[.2,.04],[.235,0],[.225,0],[.19,.035],[.05,.175],[.03,.18]],36);for(let[R,P]of[-1.35,0,1.35].entries()){let F=[3520678,15886939,16036922][R],H=Fe([z(U.cyl(.008,.008,2,6),O.matte(2761250),{y:1.2,shadow:!1}),z(M,new tn({color:F,roughness:.3,clearcoat:1,clearcoatRoughness:.1,side:Vn,emissive:16756832,emissiveIntensity:.12}),{shadow:!1}),z(U.ball(.07),O.glow(16767392,5),{y:.06,shadow:!1})],{x:P,y:2.08,z:.05,name:"lamp"});H.userData.x=P,n.lamps.push(e(H))}let b=[];for(let R=0;R<=5;R++)b.push(new D(-3.7+R*1.48,2.86-(R%2,0),l+.14));let w=R=>{let P=R*5%1;return-Math.sin(P*Math.PI)*.16},E=[],C=[16765286,16743836,8378623,11989643,16755021];for(let R=0;R<=60;R++){let P=R/60;E.push(new D(-3.7+P*7.4,2.84+w(P),l+.14))}e(z(new uo(new Ti(E),80,.006,5),O.matte(1841698),{shadow:!1}));for(let R=0;R<31;R++){let P=(R+.5)/31,F=C[R%C.length],H=new Zt({color:F}),B=e(z(U.ball(.032,.042,.032,10),H,{x:-3.7+P*7.4,y:2.8+w(P),z:l+.14,shadow:!1})),Q=new ye(F);Q.multiplyScalar(.58/(Q.r*.299+Q.g*.587+Q.b*.114)),n.bulbs.push({mesh:B,mat:H,base:Q,phase:Math.random()*We,i:R})}let L=Fe([z(U.lathe([[0,0],[.12,0],[.2,.06],[.23,.13],[.215,.13],[.185,.07],[.11,.025],[0,.02]],28),O.gloss(16249834,{rough:.35}),{}),z(U.ball(.075),O.skin(14234667),{x:-.06,y:.13,z:.02}),z(U.ball(.07),O.skin(15905076),{x:.07,y:.13,z:-.03}),z(U.ball(.068),O.skin(8370242),{x:.01,y:.15,z:.07})],{x:2.25,z:.1});e(L);let T=Fe([z(U.cyl(.11,.09,.22,24),O.gloss(4026292,{rough:.35}),{y:.11})],{x:-2.25,z:-.05});for(let R=0;R<4;R++)T.add(z(U.capsule(.014,.3,8),O.matte([13212254,11565637,14267002,10119738][R],.6),{x:(R-1.5)*.035,y:.3,z:R%2*.03,rz:(R-1.5)*.13,rx:(R%2-.5)*.2}));return e(T),n.update=(R,P)=>{n.t=P;let F=n.heat;n.ringMat.color.setRGB(1.9*F+.03,.5*F*F+.012,.06*F*F),n.ring2Mat.color.setRGB(.9*F,.2*F*F,.02*F),X.lights.pot.intensity=F*(1.1+Math.sin(P*2.9)*.035+Math.sin(P*1.7)*.025),n.wave=n.wave+(n.party-n.wave)*(1-Math.exp(-R*3));for(let H of n.bulbs){let B=2.55+Math.sin(P*1.3+H.phase)*.25,Q=.5+.5*Math.sin(P*3.6-H.i*.9);H.mat.color.copy(H.base).multiplyScalar(B+(2.45+Q*Q*1.3-B)*n.wave)}for(let[H,B]of n.lamps.entries())B.rotation.z=Math.sin(P*.7+H*2)*.012*(1+n.party*4)},n.setLayout=R=>{var P;n.hob.position.set(R.potX,0,R.potZ),X.lights.pot.position.set(R.potX,.14,R.potZ+.05);for(let[F,H]of n.lamps.entries())H.position.x=R.lampX[F],H.position.y=((P=H.userData).y0??(P.y0=H.position.y))+(R.lampY||0)},n}function A1(){let n={group:new gt},e=ir(8,256,(h,u,f)=>{let d=h.createLinearGradient(0,0,0,f);d.addColorStop(0,"#070b24"),d.addColorStop(.45,"#121a4a"),d.addColorStop(.75,"#2a2a6e"),d.addColorStop(.92,"#5a3a86"),d.addColorStop(1,"#8a4a80"),h.fillStyle=d,h.fillRect(0,0,u,f)}),t=new Dt(new oi(130,46),new Zt({map:e,fog:!1,depthWrite:!1}));t.position.set(0,14,-62),t.renderOrder=-10,n.group.add(t);let i=260,s=new Float32Array(i*3),r=new Float32Array(i*3);for(let h=0;h<i;h++){s[h*3]=(Math.random()-.5)*120,s[h*3+1]=2+Math.pow(Math.random(),.7)*32,s[h*3+2]=-60;let u=.5+Math.random()*1.6,f=Math.random();r[h*3]=u*(1+f*.1),r[h*3+1]=u,r[h*3+2]=u*(1.15-f*.2)}let o=new Mt;o.setAttribute("position",new Vt(s,3)),o.setAttribute("color",new Vt(r,3));let a=ir(32,32,(h,u)=>{let f=h.createRadialGradient(u/2,u/2,0,u/2,u/2,u/2);f.addColorStop(0,"rgba(255,255,255,1)"),f.addColorStop(.25,"rgba(255,255,255,.7)"),f.addColorStop(1,"rgba(255,255,255,0)"),h.fillStyle=f,h.fillRect(0,0,u,u)});n.stars=new oo(o,new fa({size:5,sizeAttenuation:!1,map:a,vertexColors:!0,transparent:!0,depthWrite:!1,fog:!1,blending:Cr})),n.stars.renderOrder=-9,n.group.add(n.stars);let l=ir(256,256,(h,u)=>{let f=h.createRadialGradient(u*.42,u*.4,u*.05,u/2,u/2,u*.48);f.addColorStop(0,"#fffdf0"),f.addColorStop(.7,"#fbeec2"),f.addColorStop(1,"#e9d49a"),h.fillStyle=f,h.beginPath(),h.arc(u/2,u/2,u*.48,0,We),h.fill(),h.fillStyle="rgba(205,180,120,.35)";for(let[d,p,x]of[[.36,.36,.09],[.62,.3,.055],[.58,.62,.11],[.3,.64,.05],[.72,.5,.04]])h.beginPath(),h.arc(u*d,u*p,u*x,0,We),h.fill()});n.moon=new Dt(new Ms(3.1,48),new Zt({map:l,fog:!1,transparent:!0,color:new ye(1.5,1.45,1.3)})),n.moon.position.set(13,15.5,-58),n.moon.renderOrder=-8;let c=new Dt(new Ms(9,40),new Zt({map:a,fog:!1,transparent:!0,opacity:.32,depthWrite:!1,blending:Cr,color:13621503}));return c.position.set(13,15.5,-58.5),c.renderOrder=-8.5,n.group.add(c,n.moon),n.setLayout=h=>{n.moon.position.x=c.position.x=h.moonX,n.moon.position.y=c.position.y=h.moonY},n}var Nf=700,R1=260,iE={dot:0,star:1,heart:2,ring:3,puff:4,note:5,spark:6,drop:7},Ic,es,d0,Lc,Ja,ja,zo=0,qn,Ii=0,zf=[],ar=[],C1=new _t,sE=new kn,rE=new Oi,oE=new D,aE=new D,qr=new ye;function lE(){return ir(256,128,n=>{let e=(t,i)=>{n.save(),n.translate(t%4*64+32,Math.floor(t/4)*64+32),i(),n.restore()};n.fillStyle="#fff",n.strokeStyle="#fff",e(0,()=>{let t=n.createRadialGradient(0,0,0,0,0,30);t.addColorStop(0,"rgba(255,255,255,1)"),t.addColorStop(.4,"rgba(255,255,255,.75)"),t.addColorStop(1,"rgba(255,255,255,0)"),n.fillStyle=t,n.fillRect(-32,-32,64,64)}),e(1,()=>{n.beginPath();for(let t=0;t<10;t++){let i=t%2?12:28,s=-Math.PI/2+t*Math.PI/5;n.lineTo(Math.cos(s)*i,Math.sin(s)*i)}n.closePath(),n.lineJoin="round",n.lineWidth=5,n.stroke(),n.fill()}),e(2,()=>{n.beginPath(),n.moveTo(0,24),n.bezierCurveTo(-34,-2,-22,-30,0,-12),n.bezierCurveTo(22,-30,34,-2,0,24),n.fill()}),e(3,()=>{n.lineWidth=4,n.beginPath(),n.arc(0,0,24,0,We),n.stroke(),n.beginPath(),n.arc(-9,-9,5,0,We),n.fill()}),e(4,()=>{for(let[t,i,s]of[[0,2,20],[-12,4,14],[12,5,14],[-4,-8,14],[8,-6,12]]){let r=n.createRadialGradient(t,i,0,t,i,s);r.addColorStop(0,"rgba(255,255,255,.9)"),r.addColorStop(1,"rgba(255,255,255,0)"),n.fillStyle=r,n.fillRect(-32,-32,64,64)}}),e(5,()=>{n.beginPath(),n.ellipse(-8,16,10,7.5,-.4,0,We),n.fill(),n.fillRect(-1,-24,5,40),n.beginPath(),n.moveTo(4,-24),n.quadraticCurveTo(24,-18,20,2),n.quadraticCurveTo(18,-10,4,-12),n.fill()}),e(6,()=>{n.beginPath();for(let i=0;i<8;i++){let s=i%2?5:30,r=i*Math.PI/4;n.lineTo(Math.cos(r)*s,Math.sin(r)*s)}n.closePath(),n.fill();let t=n.createRadialGradient(0,0,0,0,0,16);t.addColorStop(0,"rgba(255,255,255,1)"),t.addColorStop(1,"rgba(255,255,255,0)"),n.fillStyle=t,n.fillRect(-32,-32,64,64)}),e(7,()=>{n.beginPath(),n.moveTo(0,-24),n.bezierCurveTo(18,0,16,22,0,22),n.bezierCurveTo(-16,22,-18,0,0,-24),n.fill()})},{srgb:!1})}var cE=`
attribute vec4 aColor; attribute vec4 aMisc;
uniform float uScale;
varying vec4 vColor; varying vec3 vMisc;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp( aMisc.x * uScale / max( 0.1, -mv.z ), 1.0, 240.0 );
  vColor = aColor; vMisc = aMisc.yzw;
}`,hE=`
uniform sampler2D uAtlas;
varying vec4 vColor; varying vec3 vMisc;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float c = cos( vMisc.y ), s = sin( vMisc.y );
  p = vec2( c * p.x - s * p.y, s * p.x + c * p.y ) * 1.18 + 0.5;
  if ( p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 ) discard;
  vec2 cell = vec2( mod( vMisc.x, 4.0 ), floor( vMisc.x / 4.0 ) );
  float a = texture2D( uAtlas, ( cell + p ) / vec2( 4.0, 2.0 ) ).a * vColor.a;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( vColor.rgb * a, a * ( 1.0 - vMisc.z ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,ct={init(){Lc=new Float32Array(Nf*3),Ja=new Float32Array(Nf*4),ja=new Float32Array(Nf*4),es=new Mt,es.setAttribute("position",new Vt(Lc,3).setUsage(Ta)),es.setAttribute("aColor",new Vt(Ja,4).setUsage(Ta)),es.setAttribute("aMisc",new Vt(ja,4).setUsage(Ta));let n=lE();n.flipY=!1,n.needsUpdate=!0,d0=new dn({uniforms:{uAtlas:{value:n},uScale:{value:500}},vertexShader:cE,fragmentShader:hE,transparent:!0,depthWrite:!1,blending:wa,blendSrc:Pr,blendDst:Js,blendSrcAlpha:Pr,blendDstAlpha:Js}),Ic=new oo(es,d0),Ic.frustumCulled=!1,Ic.renderOrder=20,es.setDrawRange(0,0),X.scene.add(Ic);let e=new Zt({side:Vn});qn=new ro(new oi(.05,.03),e,R1),qn.instanceMatrix.setUsage(Ta),qn.frustumCulled=!1,qn.count=0,qn.setColorAt(0,qr.set(16777215)),X.scene.add(qn),of(t=>ct.update(t))},emit(n){zo>=Nf||(zf[zo++]={x:n.x,y:n.y,z:n.z,vx:n.vx||0,vy:n.vy||0,vz:n.vz||0,g:n.g||0,drag:n.drag||0,life:n.life||1,t:-(n.delay||0),size:n.size||.08,grow:n.grow||0,glyph:iE[n.glyph||"dot"],r:n.r??1,gg:n.gg??1,b:n.b??1,a:n.a??1,add:n.add??0,rot:n.rot??0,spin:n.spin||0,sway:n.sway||0,ph:te(We),fadeIn:n.fadeIn??.1,pop:n.pop||0})},burst(n,e,t={}){let i=Math.round((t.n||10)*(X.reduced?.5:1)*(X.tier===0?.7:1)),s=o=>(qr.set(o),{r:qr.r,gg:qr.g,b:qr.b}),r=t.scale||1;for(let o=0;o<i;o++){let a=te(We),l=te(-1,1),c=Math.sqrt(1-l*l),h=Math.cos(a)*c,u=l,f=Math.sin(a)*c,d={x:e.x,y:e.y,z:e.z};if(n==="spark"){let p=te(.5,1.6)*r;ct.emit({...d,...s(t.color||nn([16773808,16765286,16777215])),vx:h*p,vy:u*p+.4,vz:f*p,drag:2.4,g:-.6,life:te(.5,.95),size:te(.05,.11)*r,glyph:"spark",add:.85,spin:te(-4,4),delay:te(.08)})}else if(n==="star"){let p=te(.8,1.9)*r;ct.emit({...d,...s(t.color||16765503),vx:h*p,vy:Math.abs(u)*p+.9,vz:f*p*.6,drag:1.4,g:-3.2,life:te(.8,1.3),size:te(.07,.13)*r,glyph:"star",add:.3,spin:te(-6,6),rot:te(We)})}else if(n==="heart")ct.emit({...d,x:e.x+te(-.18,.18)*r,z:e.z+te(-.1,.1),...s(t.color||nn([16735631,16748464,16727406])),vy:te(.35,.7),drag:.4,life:te(1,1.6),size:te(.08,.14)*r,glyph:"heart",sway:te(.4,.9),delay:o*.07,pop:1});else if(n==="note")ct.emit({...d,x:e.x+te(-.1,.1),...s(t.color||nn([16743836,8378623,16765286,11989643])),vy:te(.5,.8),vx:te(-.2,.2),drag:.3,life:te(1,1.5),size:te(.1,.14)*r,glyph:"note",sway:te(.5,1),delay:o*.08,pop:1});else if(n==="splash"){let p=te(.7,1.5)*r;ct.emit({...d,x:e.x+h*.12,z:e.z+f*.12,...s(t.color||10475762),vx:h*p*.6,vy:te(1.4,2.6)*r,vz:f*p*.6,g:-7.5,life:te(.45,.75),size:te(.035,.07)*r,glyph:"drop",rot:Math.PI})}else if(n==="poof"){let p=te(.5,1.3)*r;ct.emit({...d,...s(t.color||16777215),vx:h*p,vy:u*p*.7+.3,vz:f*p,drag:3,life:te(.5,.9),size:te(.16,.3)*r,grow:.35,glyph:"puff",a:.75,rot:te(We),spin:te(-1,1)})}else if(n==="bubble")ct.emit({...d,x:e.x+te(-.2,.2)*r,z:e.z+te(-.2,.2)*r,...s(t.color||16777215),vy:te(.25,.6),drag:.2,life:te(.7,1.3),size:te(.04,.09)*r,glyph:"ring",sway:te(.2,.5),a:.8,delay:te(.3)});else if(n==="crumb"){let p=te(.4,1.1)*r;ct.emit({...d,...s(t.color||16777215),vx:h*p*.5,vy:te(.2,.8),vz:f*p*.5,g:-4.5,life:te(.5,.8),size:te(.02,.04)*r,glyph:"dot"})}}},steam(n,e,t,i=.22){if(e<=0||Math.random()>t*e*11)return;let s=te(We),r=Math.sqrt(Math.random())*i;ct.emit({x:n.x+Math.cos(s)*r,y:n.y,z:n.z+Math.sin(s)*r,vy:te(.2,.36),vx:te(-.04,.04),drag:.5,life:te(.9,1.5),size:te(.07,.12),grow:.1,glyph:"puff",a:.05+e*.07,rot:te(We),spin:te(-.5,.5),sway:.2,fadeIn:.35})},confetti(n,e=60,t=1.4,i=3){e=Math.round(e*(X.reduced?.4:1)*(X.tier===0?.6:1));let s=[16735610,16763196,3526836,6080767,11766015,16777215,16751164];for(let r=0;r<e&&Ii<R1;r++){let o=te(We),a=te(.3,1)*t;ar[Ii]={x:n.x+te(-.1,.1),y:n.y,z:n.z+te(-.1,.1),vx:Math.cos(o)*a,vy:te(.5,1)*i,vz:Math.sin(o)*a*.6,rx:te(We),ry:te(We),rz:te(We),sx:te(-9,9),sy:te(-9,9),life:te(2.6,3.8),t:0,ph:te(We),s:te(.8,1.5)},qn.setColorAt(Ii,qr.set(nn(s))),Ii++}qn.instanceColor&&(qn.instanceColor.needsUpdate=!0)},rain(n=90,e={x:0,y:2.4,z:0},t=3){let i=Ii;ct.confetti({x:e.x,y:e.y,z:e.z},n,.6,.4);for(let s=i;s<Ii;s++)ar[s].x=e.x+te(-t/2,t/2),ar[s].y=e.y+te(0,1.4),ar[s].z=e.z+te(-.9,.6),ar[s].vy=te(-.6,.1),ar[s].life=te(3,4.4)},update(n){if(!Ic)return;d0.uniforms.uScale.value=X.renderer.getDrawingBufferSize(uE).y/(2*Math.tan(vo.degToRad(X.camera.fov)/2)),n=Math.min(n,.05);let e=0;for(;e<zo;){let i=zf[e];if(i.t+=n,i.t>=i.life){zf[e]=zf[--zo];continue}if(i.t>=0){let c=Math.exp(-i.drag*n);i.vx*=c,i.vy=i.vy*c+i.g*n,i.vz*=c,i.x+=i.vx*n,i.y+=i.vy*n,i.z+=i.vz*n,i.rot+=i.spin*n}let s=Math.max(0,i.t)/i.life,r=i.t<0?0:Math.min(1,s/i.fadeIn)*Math.min(1,(1-s)*3),o=i.pop?Math.min(1,s*8)*(1+Math.max(0,.25-s*2.5)):1,a=e*3,l=e*4;Lc[a]=i.x+(i.sway?Math.sin(i.t*3+i.ph)*i.sway*.08:0),Lc[a+1]=i.y,Lc[a+2]=i.z,Ja[l]=i.r,Ja[l+1]=i.gg,Ja[l+2]=i.b,Ja[l+3]=i.a*r,ja[l]=(i.size+i.grow*s)*o,ja[l+1]=i.glyph,ja[l+2]=i.rot,ja[l+3]=i.add,e++}es.setDrawRange(0,zo),es.attributes.position.needsUpdate=es.attributes.aColor.needsUpdate=es.attributes.aMisc.needsUpdate=!0;let t=0;for(;t<Ii;){let i=ar[t];if(i.t+=n,i.t>=i.life||i.y<-1.2){Ii--,t!==Ii&&(ar[t]=ar[Ii],qn.getColorAt(Ii,qr),qn.setColorAt(t,qr));continue}i.vy-=2.6*n;let s=Math.exp(-1.6*n);i.vx*=s,i.vz*=s,i.vy<-.75&&(i.vy=-.75),i.x+=(i.vx+Math.sin(i.t*4+i.ph)*.25)*n,i.y+=i.vy*n,i.z+=i.vz*n,i.rx+=i.sx*n,i.ry+=i.sy*n;let r=Math.min(1,(i.life-i.t)*2.5)*i.s;C1.compose(aE.set(i.x,i.y,i.z),sE.setFromEuler(rE.set(i.rx,i.ry,i.rz)),oE.set(r,r,r)),qn.setMatrixAt(t,C1),t++}qn.count=Ii,qn.instanceMatrix.needsUpdate=!0,qn.instanceColor&&(qn.instanceColor.needsUpdate=!0)},clear(){zo=0,Ii=0,es&&es.setDrawRange(0,0),qn&&(qn.count=0)},get count(){return zo+Ii}},uE=new ae;var lr=24,hr=32,P1=24,Of=26,on=-2.4,ns=-2.12,fE=.52,dE=2.95,pE=-3.05,mE=2.5,Yn=Math.PI/180,Kn={y:1.389,z:3.233},I1={wide:{top:1.25,bot:-7.2,half:22.3,minV:.86,min:.6,max:1,bias:0},tall:{top:4.6,bot:-7.2,half:10.7,minV:.66,min:.5,max:1.05,bias:0}},cr={y:-1,z:-36},Dn=n=>{let e=new ye(n);return[e.r,e.g,e.b]},Qt=(n,e)=>[n[0]*e,n[1]*e,n[2]*e],Gi=(n,e,t)=>{let i=Math.hypot(n,e,t)||1;return[n/i,e/i,t/i]},L1=(n,e,t)=>{let i=yt((t-n)/(e-n));return i*i*(3-2*i)},Ff=(n,e)=>(Kn.z-e)*Math.tan(n*Yn);function Bf(n){let e=n>>>0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}var me={cream:Dn(16768936),peach:Dn(16760200),rose:Dn(16750508),mint:Dn(9366219),sky:Dn(9226495),lilac:Dn(12559615),butter:Dn(16768112),coral:Dn(16748664),stone:Dn(15521980),white:Dn(16774888),terra:Dn(14836796),plum:Dn(10111648),teal:Dn(3123368),slate:Dn(5599432),berry:Dn(13911662),moss:Dn(5220456),red:Dn(15746122),leaf:Dn(4168282),rock:Dn(8423592)},U1=[[1,.52,.14],[1,.42,.09],[1,.62,.24],[1,.34,.06]],Mi=[[1,.48,.12],[1,.6,.22],[1,.38,.1]],$r=[1,.26,.46],Fo=[.16,.9,.78],gE=[.5,.34,1],Ns=[1,.8,.52],xE=[0,0,0],Yr=[$r,[1,.78,.3],Fo,gE,[1,.56,.24]],p0=[.5,.62,.6],yE=[{b:[.0042,.0044,.013],m:[.007,.011,.028]},{b:[.0085,.009,.027],m:[.011,.017,.042]},{b:[.015,.0155,.044],m:[.012,.018,.044]}],Vi=0,gn=1,Ka=2,ur=3,Ct=4,di=[0,0,1],kf=[0,1,0],Uo=0,x0=1,Di=2,Dc=3,_0=4,O1=5,B1=6,Oo=7,vE=[[40/128,56/128],[40/128,56/128],[40/128,60/128],[56/128,56/128],[1,1],[88/128,88/128],[84/128,44/128],[1,1]],Uf=null;function _E(){return Uf||(Uf=ir(512,256,n=>{let e=(a,l,c)=>h=>{let u=-a/2-h,f=-l/2-h,d=a+h*2,p=l+h*2,x=Math.max(.01,Math.min(c+h,d/2,p/2));n.beginPath(),n.moveTo(u+x,f),n.arcTo(u+d,f,u+d,f+p,x),n.arcTo(u+d,f+p,u,f+p,x),n.arcTo(u,f+p,u,f,x),n.arcTo(u,f,u+d,f,x),n.closePath()},t=(a,l)=>c=>{let h=a/2+c,u=-l/2-c,f=l/2+c;n.beginPath(),n.moveTo(-h,f),n.lineTo(-h,u+h),n.arc(0,u+h,h,Math.PI,0),n.lineTo(h,f),n.closePath()},i=a=>l=>{n.beginPath(),n.arc(0,0,Math.max(.1,a+l),0,We)},s=(a,l=185)=>{let c=n.createLinearGradient(0,-a/2,0,a/2);c.addColorStop(0,`rgb(0,0,${l})`),c.addColorStop(1,"rgb(0,0,255)"),n.fillStyle=c,n.fillRect(-64,-64,128,128)},r=(a,l,c,h,u,f=!0)=>{n.save(),n.beginPath(),n.rect((a&3)*128,(a>>2)*128,128,128),n.clip(),n.translate((a&3)*128+64,(a>>2)*128+64),n.globalCompositeOperation="source-over",n.fillStyle="#00f",n.fillRect(-64,-64,128,128),l&&l(),n.globalCompositeOperation="lighter";let d=18;if(c)for(let p=0;p<d;p++){let x=p/(d-1);n.fillStyle=`rgba(255,0,0,${u*2*(1-x)/d+.003})`,c(x*h),n.fill()}if(c&&f)for(let p=0;p<6;p++)n.fillStyle="rgba(0,255,0,.168)",c(2.4-p*1.1),n.fill();return()=>n.restore()},o=(a,l)=>{let c=n.createRadialGradient(0,0,0,0,0,a);for(let h=0;h<=10;h++){let u=h/10;c.addColorStop(u,`rgba(255,0,0,${l*(Math.exp(-4.2*u*u)-Math.exp(-4.2))/(1-Math.exp(-4.2))})`)}n.fillStyle=c,n.fillRect(-64,-64,128,128)};n.fillStyle="#000",n.fillRect(0,0,512,256),r(Uo,()=>s(56),e(40,56,5),34,.6)(),r(x0,()=>{s(56),n.fillStyle="rgb(0,0,150)",n.beginPath(),n.moveTo(-22,-30),n.lineTo(-6,-30),n.quadraticCurveTo(-10,-8,-22,8),n.fill(),n.beginPath(),n.moveTo(22,-30),n.lineTo(6,-30),n.quadraticCurveTo(10,-8,22,8),n.fill(),n.fillStyle="rgb(0,0,36)",n.fillRect(-2,-30,4,60),n.fillRect(-22,-4,44,4)},e(40,56,4),34,.6)(),r(Di,()=>{s(60),n.fillStyle="rgb(0,0,36)",n.fillRect(-2,-32,4,64),n.fillRect(-22,-10,44,4)},t(40,60),32,.6)(),r(Dc,()=>{let a=n.createRadialGradient(0,0,0,0,0,29);a.addColorStop(0,"rgb(0,0,150)"),a.addColorStop(.75,"rgb(0,0,200)"),a.addColorStop(1,"rgb(0,0,255)"),n.fillStyle=a,n.fillRect(-64,-64,128,128)},i(27),34,.5)();{let a=r(_0,null,null);o(63,1),a()}r(O1,()=>{n.strokeStyle="rgb(0,0,120)",n.lineWidth=5,n.beginPath(),n.arc(0,0,40,0,We),n.stroke(),n.strokeStyle="rgb(0,0,60)",n.lineWidth=3;for(let a=0;a<12;a++){let l=a*We/12;n.beginPath(),n.moveTo(Math.sin(l)*31,-Math.cos(l)*31),n.lineTo(Math.sin(l)*36,-Math.cos(l)*36),n.stroke()}n.strokeStyle="rgb(0,0,20)",n.lineCap="round",n.lineWidth=6,n.beginPath(),n.moveTo(0,0),n.lineTo(-17,-11),n.stroke(),n.lineWidth=4,n.beginPath(),n.moveTo(0,0),n.lineTo(25,-16),n.stroke(),n.fillStyle="rgb(0,0,20)",n.beginPath(),n.arc(0,0,4.5,0,We),n.fill()},i(43),19,.55)(),r(B1,()=>{s(44,200),n.fillStyle="rgb(0,0,40)",n.fillRect(-15,-24,3.5,48),n.fillRect(11.5,-24,3.5,48),n.fillRect(-44,-11,88,3.5)},e(84,44,4),21,.6)();{let a=r(Oo,null,null);o(40,.85);for(let l of[0,Math.PI/2])n.save(),n.rotate(l),n.scale(1,.06),o(63,.9),n.restore();for(let l=0;l<6;l++)n.fillStyle="rgba(0,255,0,.168)",n.beginPath(),n.arc(0,0,9-l*1.2,0,We),n.fill();a()}},{srgb:!1,aniso:2}),Uf)}var Nc=`
#ifdef USE_FOG
  uniform vec3 fogColor;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
float fogAmt( float d ) {
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      return 1.0 - exp( - fogDensity * fogDensity * d * d );
    #else
      return smoothstep( fogNear, fogFar, d );
    #endif
  #else
    return 0.0;
  #endif
}
vec3 fogMix( vec3 c, float f ) {
  #ifdef USE_FOG
    return mix( c, fogColor, f );
  #else
    return c;
  #endif
}`,el=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`,y0=on.toFixed(3),bE=`
attribute vec3 aNight; attribute vec3 aGlow; attribute float aId;
uniform float uOn[${hr}]; uniform float uPulse[${hr}]; uniform vec3 uFlash;
varying vec3 vCol;
${Nc}
void main() {
  int id = int( aId + 0.5 );
  float on = uOn[ id ];
  float k = on * on * ( 3.0 - 2.0 * on );
  vec3 c = aNight * ( 1.0 + uFlash * 7.0 ) + aGlow * ( k + uPulse[ id ] * 0.9 );
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  vCol = fogMix( c, fogAmt( - mv.z ) );
}`,ME=`
varying vec3 vCol;
void main() {
  gl_FragColor = vec4( vCol, 1.0 );
  ${el}
}`,wE=`
attribute vec3 aColor; attribute vec4 aData; attribute vec4 aParm;
uniform float uOn[${hr}]; uniform float uPulse[${hr}]; uniform float uTime; uniform float uBeam; uniform vec3 uGlass;
varying vec2 vUv; varying vec3 vLit; varying vec4 vGlass; varying float vHalo;
${Nc}
void main() {
  vUv = uv;
  int id = int( aData.x + 0.5 );
  float on = uOn[ id ], pulse = uPulse[ id ];
  float seed = aData.z, mode = aData.w;
  float w = clamp( ( on - aData.y * 0.7 ) / 0.3, 0.0, 1.0 );
  float lit = 0.0, boost = 1.0 + pulse * aParm.w;
  if ( mode < 0.5 ) {
    lit = w * mix( 0.75 + 0.25 * sin( w * 14.0 + seed * 40.0 ), 1.0, w );
  } else if ( mode < 1.5 ) {
    lit = on * on; boost = 1.0;
    lit += pulse * aParm.w;
  } else if ( mode < 2.5 ) {
    lit = w * ( 0.72 + 0.28 * sin( 6.2832 * ( uTime * 0.4 + seed ) ) );
  } else if ( mode < 3.5 ) {
    float s = 0.5 + 0.5 * sin( uTime * 3.2 - seed * 6.2832 );
    lit = w * ( 0.4 + 0.6 * s * s );
  } else if ( mode < 4.5 ) {
    float c = cos( uBeam - seed * 6.2832 );
    lit = w * ( 0.45 + 1.5 * pow( abs( c ), 60.0 ) );
  }
  float tw = 1.0 + aParm.z * sin( uTime * ( 1.1 + seed * 2.7 ) + seed * 61.0 );
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  float fog = fogAmt( - mv.z );
  vLit = aColor * ( lit * tw * boost * ( 1.0 - fog * 0.7 ) );
  vHalo = aParm.x;
  float g = aParm.y * ( 1.0 - min( 1.0, lit ) );
  vGlass = vec4( fogMix( uGlass * ( 0.7 + 0.7 * fract( seed * 13.7 ) ), fog ), 1.0 ) * g;
}`,SE=`
uniform sampler2D uAtlas;
varying vec2 vUv; varying vec3 vLit; varying vec4 vGlass; varying float vHalo;
void main() {
  vec3 t = texture2D( uAtlas, vUv ).rgb;
  vec3 c = vLit * ( t.g * t.b + t.r * vHalo ) + vGlass.rgb * ( t.g * ( 0.55 + 0.45 * t.b ) );
  float a = t.g * vGlass.a;
  if ( max( max( c.r, c.g ), max( c.b, a ) ) < 0.0015 ) discard;
  gl_FragColor = vec4( c, a );
  ${el}
}`,EE=`
varying vec3 vPos; varying float vDepth;
void main() {
  vPos = position;
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vDepth = - mv.z;
  gl_Position = projectionMatrix * mv;
}`,TE=`
uniform vec3 uCam; uniform float uTime; uniform float uTown; uniform vec3 uFlash; uniform float uMoonTan;
varying vec3 vPos; varying float vDepth;
${Nc}
void main() {
  vec2 d = vPos.xz - uCam.xz;
  float dist = length( d );
  float h = max( 0.4, uCam.y - ( ${y0} ) );
  float far = 1.0 - smoothstep( 0.0, 0.2, h / max( dist, 1.0 ) );
  float calm = smoothstep( 58.0, 16.0, dist );
  float r1 = sin( vPos.z * 2.6 + sin( vPos.x * 0.55 + uTime * 0.45 ) * 1.4 + sin( vPos.x * 7.0 + vPos.z * 1.3 ) * 1.6 + uTime * 0.9 );
  float r2 = sin( vPos.z * 6.1 - vPos.x * 1.1 - uTime * 1.6 ) * calm;
  float rip = r1 * 0.65 + r2 * 0.35;
  vec3 deep = vec3( 0.0055, 0.009, 0.028 );
  vec3 sheen = mix( vec3( 0.052, 0.034, 0.105 ), vec3( 0.115, 0.058, 0.095 ), uTown );
  vec3 c = mix( deep, sheen, far * far * ( 0.8 + 0.2 * rip ) );
  c += vec3( 0.016, 0.02, 0.04 ) * smoothstep( 0.55, 1.0, rip ) * ( 0.25 + 0.75 * far );
  float az = d.x / max( 1.0, - d.y );
  float moon = exp( - pow( ( az - uMoonTan ) / 0.05, 2.0 ) ) * smoothstep( 0.1, 0.9, rip ) * far;
  c += vec3( 0.09, 0.11, 0.17 ) * moon;
  c += uFlash * ( 0.3 * far );
  gl_FragColor = vec4( fogMix( c, fogAmt( vDepth ) ), 1.0 );
  ${el}
}`,AE=`
attribute vec4 aBase; attribute vec2 aQ; attribute vec3 aColor; attribute vec2 aMisc;
uniform vec3 uCam; uniform float uOn[${hr}]; uniform float uPulse[${hr}];
varying vec3 vC; varying vec2 vQ; varying vec3 vW;
${Nc}
void main() {
  int id = int( aMisc.x + 0.5 );
  float on = uOn[ id ];
  float h = max( 0.5, uCam.y - ( ${y0} ) );
  float t = h / ( h + aBase.w * 1.8 * aQ.y );
  vec2 dir = aBase.xy - uCam.xz;
  vec2 p = uCam.xz + dir * t;
  p += normalize( vec2( - dir.y, dir.x ) ) * ( aQ.x * aBase.z * t );
  vec4 mv = modelViewMatrix * vec4( p.x, ${y0} + 0.02, p.y, 1.0 );
  gl_Position = projectionMatrix * mv;
  vC = aColor * ( ( on * on + uPulse[ id ] * 0.7 ) * ( 1.0 - fogAmt( - mv.z ) * 0.7 ) );
  vQ = aQ; vW = vec3( p, aMisc.y );
}`,RE=`
uniform float uTime;
varying vec3 vC; varying vec2 vQ; varying vec3 vW;
void main() {
  float u = vQ.x, sd = vW.z;
  float soft = 1.0 - u * u; soft *= soft;
  float cols = exp( - pow( ( u + 0.5 - 0.25 * sd ) / 0.17, 2.0 ) ) + exp( - pow( ( u - 0.08 + 0.2 * sd ) / 0.2, 2.0 ) ) + 0.8 * exp( - pow( ( u - 0.62 + 0.15 * sd ) / 0.15, 2.0 ) );
  float along = pow( 1.0 - vQ.y, 1.3 ) * smoothstep( 0.0, 0.03, vQ.y );
  float ph = 2.6 * sin( vW.x * 5.3 + 1.9 * sin( vW.x * 2.1 + sd * 30.0 ) + uTime * 0.6 );          // two trains of ripples that cross
  float w1 = sin( vW.y * 7.9 + ph + uTime * 2.1 );
  float w2 = sin( vW.y * 3.7 - ph * 0.7 + vW.x * 2.3 - uTime * 1.4 );
  float rip = smoothstep( -0.5, 0.8, w1 * 0.6 + w2 * 0.55 );
  gl_FragColor = vec4( vC * ( ( cols * 0.85 + soft * 0.3 ) * along * ( 0.5 + 0.5 * rip ) ), 0.0 );
  ${el}
}`,CE=`
varying vec2 vUv; varying vec3 vWorld;
void main() { vUv = uv; vec4 w = modelMatrix * vec4( position, 1.0 ); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,PE=`
uniform float uTown; uniform vec3 uFlash;
varying vec2 vUv; varying vec3 vWorld;
void main() {
  float y = vUv.y;
  float a = 1.0 - smoothstep( 0.3, 1.0, y );
  float yHit = cameraPosition.y + ( vWorld.y - cameraPosition.y ) * ( cameraPosition.z + 62.0 ) / max( 1.0, cameraPosition.z - vWorld.z );
  float under = 1.0 - smoothstep( -8.6, -5.0, yHit );
  vec3 sky = pow( mix( vec3( 0.541, 0.290, 0.502 ), vec3( 0.027, 0.043, 0.141 ), clamp( ( yHit + 9.0 ) / 46.0, 0.0, 1.0 ) ), vec3( 2.2 ) );
  vec3 glow = mix( vec3( 0.20, 0.07, 0.21 ), vec3( 0.40, 0.15, 0.16 ), uTown * 0.6 );
  vec3 c = mix( glow, sky, smoothstep( 0.05, 0.6, y ) ) + uFlash * ( 0.35 * ( 1.0 - y ) );
  gl_FragColor = vec4( c, max( a * a, under ) );
  ${el}
}`,IE=`
attribute vec3 aB;
uniform vec3 uLamp; uniform float uBeam; uniform float uOn[${hr}]; uniform float uBeamId;
varying vec2 vB; varying float vI;
${Nc}
void main() {
  float a = uBeam + ( aB.z > 0.0 ? 0.0 : 3.14159265 );
  vec3 lv = ( modelViewMatrix * vec4( uLamp, 1.0 ) ).xyz;
  vec3 ax = ( modelViewMatrix * vec4( sin( a ), -0.02, cos( a ), 0.0 ) ).xyz;
  float sc = length( ax );
  ax /= sc;
  vec3 eye = normalize( - lv );
  vec3 sd = cross( ax, eye );
  float sl = length( sd );
  sd /= max( sl, 0.001 );
  vec3 p = lv + ax * ( aB.x * 15.0 * sc ) + sd * ( aB.y * ( 0.1 + aB.x * 2.4 ) * sc );
  gl_Position = projectionMatrix * vec4( p, 1.0 );
  vB = aB.xy;
  float on = uOn[ int( uBeamId + 0.5 ) ];
  vI = on * on * ( 0.3 + 0.7 * sl ) * ( 1.0 - fogAmt( - lv.z ) * 0.6 );
}`,LE=`
varying vec2 vB; varying float vI;
void main() {
  float across = 1.0 - abs( vB.y ); across = across * across * ( 3.0 - 2.0 * across );
  float along = pow( 1.0 - vB.x, 1.6 ) * smoothstep( 0.0, 0.015, vB.x );
  gl_FragColor = vec4( vec3( 1.0, 0.8, 0.5 ) * ( across * along * vI * 0.5 ), 0.0 );
  ${el}
}`,m0={transparent:!0,depthWrite:!1,blending:wa,blendEquation:Zs,blendSrc:Pr,blendDst:Js,blendSrcAlpha:Pr,blendDstAlpha:Js};function Qa(n,e,t,i={}){return new dn({vertexShader:n,fragmentShader:e,uniforms:{...ds.clone(ze.fog),...t},fog:!0,...i})}function k1(){let n=[],e=[],t=[],i=[],s=[],r=0;return{get tris(){return s.length/3},v(o,a,l,c,h,u,f,d,p,x){return n.push(o,a,l),e.push(c,h,u),t.push(f,d,p),i.push(x),r++},tri(o,a,l){s.push(o,a,l)},quad(o,a,l,c){s.push(o,a,l,o,l,c)},geometry(){let o=new Mt;return o.setAttribute("position",new Oe(n,3)),o.setAttribute("aNight",new Oe(e,3)),o.setAttribute("aGlow",new Oe(t,3)),o.setAttribute("aId",new Oe(i,1)),o.setIndex(s),o}}}function H1(){let n=[],e=[],t=[],i=[],s=[],r=[],o=0;return{get count(){return o/4},add(a,l,c,h,u,f,d,p,x,m,g,_,v,y,S){let M=vE[a],b=u/M[0]/2,w=f/M[1]/2,E=.6/512,C=.6/256,L=(a&3)/4+E,T=((a&3)+1)/4-E,R=1-(a>>2)/2-C,P=1-((a>>2)+1)/2+C;n.push(l-b,c-w,h,l+b,c-w,h,l+b,c+w,h,l-b,c+w,h),e.push(L,P,T,P,T,R,L,R);for(let F=0;F<4;F++)t.push(d[0],d[1],d[2]),i.push(p,x,S,m),s.push(g,_,v,y);r.push(o,o+1,o+2,o,o+2,o+3),o+=4},geometry(){let a=new Mt;return a.setAttribute("position",new Oe(n,3)),a.setAttribute("uv",new Oe(e,2)),a.setAttribute("aColor",new Oe(t,3)),a.setAttribute("aData",new Oe(i,4)),a.setAttribute("aParm",new Oe(s,4)),a.setIndex(r),a}}}function $n(n,e,t,i,s,r,o){let a=yt((t-n.y0)/(n.y1-n.y0||1)),l=yE[n.layer],c=Math.max(0,s[0]*p0[0]+s[1]*p0[1]+s[2]*p0[2]),h=(r===gn?1.3:r===Ct?2.1:r===Ka?.85:1)*(.7+.5*a),u=c*(r===Vi?.8:1.2),f,d,p;if(r===ur)f=o[0],d=o[1],p=o[2];else{let m=n.glow*(r===gn?.055:r===Ka?.025:r===Ct?.1:(.02+.13*(1-a)*(1-a))*(.5+.5*Math.max(0,s[2])));f=o[0]*m,d=o[1]*m*.84,p=o[2]*m*.62}let x=n.bb;return x&&(e<x[0]&&(x[0]=e),e>x[1]&&(x[1]=e),t<x[2]&&(x[2]=t),t>x[3]&&(x[3]=t),i>x[4]&&(x[4]=i)),n.S.v(e,t,i,l.b[0]*h+l.m[0]*u,l.b[1]*h+l.m[1]*u,l.b[2]*h+l.m[2]*u,f,d,p,n.id)}var bi=(n,e,t,i,s,r,o,a)=>n.S.quad($n(n,e[0],e[1],e[2],r,o,a),$n(n,t[0],t[1],t[2],r,o,a),$n(n,i[0],i[1],i[2],r,o,a),$n(n,s[0],s[1],s[2],r,o,a)),Li=(n,e,t,i,s,r,o)=>n.S.tri($n(n,e[0],e[1],e[2],s,r,o),$n(n,t[0],t[1],t[2],s,r,o),$n(n,i[0],i[1],i[2],s,r,o));function Ni(n,e,t,i,s,r,o,a,l=a,c=gn,h=Vi){bi(n,[e,i,o],[t,i,o],[t,s,o],[e,s,o],di,h,a),t<1.2&&bi(n,[t,i,o],[t,i,r],[t,s,r],[t,s,o],[1,0,0],h,a),e>-1.2&&bi(n,[e,i,r],[e,i,o],[e,s,o],[e,s,r],[-1,0,0],h,a),l&&bi(n,[e,s,o],[t,s,o],[t,s,r],[e,s,r],kf,c,l)}function An(n,e,t,i,s,r,o=Vi,a=1.85){let l=Math.atan2(-e,Kn.z-t),c=Array.isArray(r[0]);for(let h=0;h<i.length-1;h++){let u=i[h][0],f=i[h][1],d=i[h+1][0],p=i[h+1][1],x=d-u,m=p-f,g=Math.hypot(x,m)||1,_=m/g,v=-x/g,y=c?r[h%r.length]:r,S=Array.isArray(o)?o[h%o.length]:o,M=-1,b=-1;for(let w=0;w<=s;w++){let E=l+(w/s-.5)*2*a,C=Math.sin(E),L=Math.cos(E),T=[_*C,v,_*L],R=$n(n,e+u*C,f,t+u*L,T,S,y),P=$n(n,e+d*C,p,t+d*L,T,S,y);w&&n.S.quad(M,R,P,b),M=R,b=P}}}function G1(n,e,t,i,s,r,o,a=gn){let l=[e-s,t,i+s],c=[e+s,t,i+s],h=[e+s,t,i-s],u=[e-s,t,i-s],f=[e,t+r,i];Li(n,l,c,f,Gi(0,s,r),a,o),e<1.2&&Li(n,c,h,f,Gi(r,s,0),a,o),e>-1.2&&Li(n,u,l,f,Gi(-r,s,0),a,o)}function wi(n,e,t,i,s,r,o,a,l){let c=i-e,h=s-t,u=Math.hypot(c,h)||1,f=-h/u*o/2,d=c/u*o/2;bi(n,[e-f,t-d,r],[i-f,s-d,r],[i+f,s+d,r],[e+f,t+d,r],di,a,l)}function v0(n,e,t,i,s,r,o,a){let l=$n(n,e,t,i,di,o,a),c=-1;for(let h=0;h<=r;h++){let u=h/r*We,f=$n(n,e+Math.cos(u)*s,t+Math.sin(u)*s,i,di,o,a);h&&n.S.tri(l,c,f),c=f}}function D1(n,e,t,i,s,r,o,a,l){let c=-1,h=-1;for(let u=0;u<=o;u++){let f=u/o*We,d=Math.cos(f),p=Math.sin(f),x=$n(n,e+d*(s-r/2),t+p*(s-r/2),i,di,a,l),m=$n(n,e+d*(s+r/2),t+p*(s+r/2),i,di,a,l);u&&n.S.quad(c,x,m,h),c=x,h=m}}function DE(n,e){let t=n(),i=t<.07?$r:t<.12?Fo:e[n()*e.length|0],s=.95+n()*.75;return[i[0]*s,i[1]*s,i[2]*s]}function Tn(n,e,t,i,s,r,o,a={}){let l=n.R,c=a.lit??l()<(a.p??.82),h=c?Qt(a.col||DE(l,a.pal||n.pal),n.gain):xE,u=a.order??yt((i-n.y0)/(n.y1-n.y0||1))*.85+l()*.15;n.L.add(e,t,i,s+n.eps,r,o,h,n.id,u,c?a.mode??0:5,a.halo??n.halo,a.glass??n.glass,a.tw??.05,a.pulse??.5,a.seed??l()),c&&(n.acc[0]+=h[0],n.acc[1]+=h[1],n.acc[2]+=h[2],n.acc[3]++)}function Rn(n,e,t,i,s,r,o={}){n.L.add(o.cell??Dc,e,t,i+n.eps,s*2,s*2,r,o.id??n.id,o.order??.04,o.mode??0,o.halo??.55,0,o.tw??.1,o.pulse??.5,o.seed??n.R())}function V1(n,e,t,i,s,r,o,a=.45){n.L.add(_0,e,t,i+n.eps,s,r,o,n.id,0,1,1,0,0,a,n.R())}function b0(n,e,t,i){let s=n.R,r=i.w,o=i.d??1.7,a=i.h,l=i.type||"side",c=i.rh??(l==="flat"?.14:r*.4),h=i.lift||0,u=(i.y??(n.layer===1&&t>-36?ns:n.ground(e,t)))+h,f=e-r/2,d=e+r/2,p=t-o/2,x=t+o/2,m=u+a,g=i.ov??.09,_=i.wall,v=i.roof;if(n.y0=u,n.y1=m+c*(l==="side"?1:.7),n.pal=i.pal||U1,Ni(n,f,d,u-.9-h,m,p,x,_,null),l==="side"){let E=(p+x)/2,C=Gi(0,x+g-E,c);bi(n,[f-g,m-.05,x+g],[d+g,m-.05,x+g],[d+g,m+c,E],[f-g,m+c,E],C,gn,v),d<1.2&&Li(n,[d,m,x],[d,m,p],[d,m+c,E],[1,0,0],Vi,_),f>-1.2&&Li(n,[f,m,p],[f,m,x],[f,m+c,E],[-1,0,0],Vi,_);for(let L=0;L<(i.dormers||0);L++){let T=f+(L+.5)*r/i.dormers,R=Math.min(.6,r/i.dormers*.52),P=x-o*.12,F=m+c*.14,H=Math.min(.5,c*.7);Ni(n,T-R/2,T+R/2,F,F+H,P-.5,P,_,null),Li(n,[T-R/2-.04,F+H,P+.03],[T+R/2+.04,F+H,P+.03],[T,F+H+R*.5,P+.03],di,gn,v),Tn(n,x0,T,F+H*.52,P,R*.6,H*.68,{order:.75+s()*.2,lit:i.fairy?!0:void 0})}if(i.fairy){let L=Math.round(r/.3);for(let T=0;T<=L;T++)Rn(n,f+T/L*r,m+c+.05,E,.042,Qt(Yr[(T+i.fairy)%5],1.5),{order:.8+.15*T/L,halo:.6,tw:.15})}}else if(l==="front"){let E=c/(r/2);Li(n,[f,m,x],[d,m,x],[e,m+c,x],di,Vi,_),f>-1.2&&bi(n,[f-g,m-g*E,x+g],[e,m+c,x+g],[e,m+c,p],[f-g,m-g*E,p],Gi(-c,r/2,0),gn,v),d<1.2&&bi(n,[d+g,m-g*E,x+g],[d+g,m-g*E,p],[e,m+c,p],[e,m+c,x+g],Gi(c,r/2,0),gn,v),wi(n,f-g,m-g*E,e,m+c+.02,x+g,.1,gn,v),wi(n,d+g,m-g*E,e,m+c+.02,x+g,.1,gn,v),i.attic!==!1&&Tn(n,i.atticCell??Dc,e,m+c*.36,x,Math.min(.3,r*.17),Math.min(.3,r*.17),{order:.95})}else if(l==="hip"){let E=r/2+g;Li(n,[f-g,m,x+g],[d+g,m,x+g],[e,m+c,t],Gi(0,o/2,c),gn,v),d<1.2&&Li(n,[d+g,m,x+g],[d+g,m,p],[e,m+c,t],Gi(c,E,0),gn,v),f>-1.2&&Li(n,[f-g,m,p],[f-g,m,x+g],[e,m+c,t],Gi(-c,E,0),gn,v)}else if(l==="mans"){let E=x-.28;bi(n,[f-g,m,x+g],[d+g,m,x+g],[d,m+c,E],[f,m+c,E],Gi(0,.5,.86),gn,v),bi(n,[f,m+c,E],[d,m+c,E],[d,m+c,p],[f,m+c,p],kf,gn,v),d<1.2&&bi(n,[d,m,x],[d,m,p],[d,m+c,p],[d,m+c,E],[1,0,0],gn,v),f>-1.2&&bi(n,[f,m,p],[f,m,x],[f,m+c,E],[f,m+c,p],[-1,0,0],gn,v);let C=i.dormers||0;for(let L=0;L<C;L++){let T=f+(L+.5)*r/C;Tn(n,Di,T,m+c*.5,x-.1,Math.min(.26,r/C*.4),c*.56,{order:.8+s()*.15})}}else Ni(n,f-.05,d+.05,m,m+c,p,x+.05,_,v);if(i.chimney!=null){let E=e+(i.chimney-.5)*r,C=(p+x)/2+(l==="side"?0:-.2),L=m+(l==="flat"?c:c*(l==="side"?.55:.35));Ni(n,E-.12,E+.12,L,m+c+.28,C-.12,C+.12,_,v)}let y=i.cols,S=i.rows,M=a/S,b=i.ww??Math.min(.42,r/y*.46),w=i.wh??Math.min(M*.56,b*1.45);for(let E=0;E<S;E++)for(let C=0;C<y;C++){let L=f+(C+.5)*r/y;if(E===0&&C===i.door){Tn(n,Di,L,u+M*.4,x,b*.95,M*.74,{col:Qt(NE(s,Mi),1.7),lit:!0,order:s()*.1});continue}if(E===0&&i.shop){C===0&&Tn(n,B1,e+(i.door!=null?r/y/2:0),u+M*.46,x,r*(i.door!=null?.5:.72),M*.56,{lit:!0,order:.05});continue}Tn(n,i.cell??(n.layer===2?Uo:x0),L,u+(E+.54)*M,x,b,w,i.winOpts)}return{x0:f,x1:d,y:u,yt:m,z1:x,top:m+c}}var NE=(n,e)=>e[n()*e.length|0];function zE(n,e,t,i={}){let s=i.lift||0,r=(t>-36?ns:n.ground(e,t))+s,o=.43,a=t+o;n.y0=r,n.y1=r+4.5,n.pal=Mi,Ni(n,e-o,e+o,r-.9-s,r+2.7,t-o,a,me.cream,null),Ni(n,e-o-.12,e+o+.12,r+2.7,r+2.82,t-o-.12,a+.12,me.stone,me.stone,Ct,Ct),Ni(n,e-o-.04,e+o+.04,r+2.82,r+3.72,t-o-.04,a+.04,me.cream,null),G1(n,e,r+3.72,t,o+.14,1,me.teal),wi(n,e,r+4.66,e,r+4.98,t,.045,Ct,me.butter);for(let[l,c]of[.95,1.55,2.15].entries())Tn(n,Uo,e,r+c,a,.17,.32,{order:.15+l*.12,lit:!0});Tn(n,Di,e,r+.34,a,.3,.56,{lit:!0,order:.02,col:Qt(Mi[1],1.8)}),n.L.add(O1,e,r+3.27,a+.04+n.eps,.78,.78,[1.25,.98,.58],n.id,.8,0,.5,2.3,.03,1,n.R()),n.acc[0]+=4,n.acc[1]+=3.2,n.acc[2]+=1.8,n.acc[3]+=2}function FE(n,e,t){let s=on+.42,r=2.6*1.3;n.y0=on,n.y1=s+r+.9*1.3,n.pal=Mi,An(n,e,t,[[1.55,on-.15],[1.2,on+.24],[.72,on+.4],[0,on+.46]],8,me.rock,Ka,2.6);let o=5,a=[],l=[],c=[];for(let p=0;p<=o;p++)a.push([un(.42,.27,p/o)*1.3,s+p/o*r]);for(let p=0;p<o;p++)l.push(p%2?me.white:me.red),c.push(p%2?Ct:Vi);n.glow=1.5,An(n,e,t,a,8,l,c),n.glow=1;let h=s+r;An(n,e,t,[[.27*1.3,h],[.43*1.3,h+.03*1.3],[.43*1.3,h+.12*1.3],[.2*1.3,h+.12*1.3]],8,me.stone,Ct),An(n,e,t,[[.2*1.3,h+.12*1.3],[.2*1.3,h+.5*1.3]],8,[1.5,1.2,.62],ur),An(n,e,t,[[.31*1.3,h+.5*1.3],[0,h+.86*1.3]],8,me.red,gn);let u=Math.atan2(-e,Kn.z-t),f=e+Math.sin(u)*.46*1.3,d=t+Math.cos(u)*.46*1.3;Tn(n,Uo,f,s+1*1.3,d,.15*1.3,.28*1.3,{lit:!0,order:.2}),Tn(n,Uo,f,s+1.85*1.3,d,.14*1.3,.25*1.3,{lit:!0,order:.4}),Tn(n,Di,f,s+.3*1.3,d,.26*1.3,.46*1.3,{lit:!0,order:.03}),n.L.add(Oo,f,h+.31*1.3,d+.05,2.1,2.1,[1.5,1.25,.8],n.id,.7,4,1,0,.04,.4,(u/We+1)%1),n.acc[0]+=5,n.acc[1]+=4,n.acc[2]+=2.2,n.acc[3]+=3,n.V.beam={x:e,y:h+.31*1.3,z:t,id:n.id}}function UE(n,e,t){let i=n.ground(e,t)-.05,s=Math.atan2(-e,Kn.z-t);n.y0=i,n.y1=i+2.3,n.pal=Mi,An(n,e,t,[[.56,i-.3],[.33,i+1.72]],6,me.cream),An(n,e,t,[[.38,i+1.72],[.33,i+1.95],[0,i+2.24]],6,me.berry,gn);let r=e+Math.sin(s)*.5,o=t+Math.cos(s)*.5;Tn(n,Di,r,i+.3,o,.26,.46,{lit:!0,order:.05}),Tn(n,Uo,r,i+1.05,o,.17,.26,{lit:!0,order:.4});let a=W1(n,e+Math.sin(s)*.46,i+1.84,t+Math.cos(s)*.46,.5,1.3);for(let l=0;l<4;l++){let c=l*We/4+.35,h=Math.cos(c),u=Math.sin(c),f=1.28,d=-u*.3,p=h*.3;wi(a,0,0,h*f,u*f,0,.05,Ct,me.cream),bi(a,[h*.3,u*.3,-.01],[h*f,u*f,-.01],[h*f+d,u*f+p,-.01],[h*.3+d,u*.3+p,-.01],di,Vi,me.peach),Rn(a,h*f,u*f,0,.05,Qt(Ns,1.7),{order:.5+l*.1,tw:.2})}v0(a,0,0,.01,.1,8,Ct,me.butter),Rn(a,0,0,.02,.07,Qt(Mi[0],2),{order:.45}),n.acc[0]+=3,n.acc[1]+=2.3,n.acc[2]+=1,n.acc[3]+=2}function OE(n,e,t){let i=n.ground(e,t)-.1,s=1.08,r=Math.atan2(-e,Kn.z-t);n.y0=i,n.y1=i+2,n.pal=[Fo,Ns,[.5,.8,1]],An(n,e,t,[[s,i-.4],[s,i+.78]],9,me.sky),An(n,e,t,[[s+.07,i+.78],[s+.07,i+.88]],9,me.stone,Ct);let o=[];for(let l=0;l<=5;l++){let c=l/5*Math.PI/2;o.push([Math.cos(c)*s,i+.88+Math.sin(c)*s])}An(n,e,t,o,9,me.mint,gn);let a=r+.5;for(let l=0;l<4;l++){let c=l/4*1.35+.12,h=(l+1)/4*1.35+.12,u=Math.cos(c)*(s+.02),f=Math.cos(h)*(s+.02),d=i+.88+Math.sin(c)*(s+.02),p=i+.88+Math.sin(h)*(s+.02),x=Math.sin(a),m=Math.cos(a),g=Math.cos(a)*.1,_=-Math.sin(a)*.1;bi(n,[e+x*u-g,d,t+m*u-_],[e+x*u+g,d,t+m*u+_],[e+x*f+g,p,t+m*f+_],[e+x*f-g,p,t+m*f-_],Gi(x,.5,m),ur,[.55,1.9,1.7])}for(let[l,c]of[-.75,-.1,.6].entries()){let h=r+c;Tn(n,Uo,e+Math.sin(h)*(s+.01),i+.4,t+Math.cos(h)*(s+.01),.2,.3,{lit:!0,order:.1+l*.1})}Rn(n,e+Math.sin(a)*.5,i+2.75,t,.5,[.7,1.5,1.6],{cell:Oo,mode:3,seed:.3,order:.9,halo:1}),n.acc[0]+=1,n.acc[1]+=3.2,n.acc[2]+=3,n.acc[3]+=2}function BE(n,e,t){let i=n.ground(e,t)-.1,s=3.5;n.y0=i,n.y1=i+s,n.pal=[Fo,$r];let r=[];for(let o=0;o<=4;o++)r.push([un(.3,.13,o/4),i-.4+o/4*2.62]);An(n,e,t,r,6,[me.lilac,me.white,me.lilac,me.white],[Vi,Ct,Vi,Ct]),An(n,e,t,[[.13,i+2.2],[.36,i+2.33],[.46,i+2.56],[.36,i+2.79],[.2,i+2.9]],8,[me.sky,[.5,1.7,1.55],[.5,1.7,1.55],me.sky],[Ct,ur,ur,Ct]),An(n,e,t,[[.31,i+2.87],[0,i+3.36]],8,me.berry,gn),An(n,e,t,[[.03,i+3.3],[.02,i+s+.12]],3,me.white,Ct);for(let o=0;o<6;o++)Rn(n,e,i+.3+o*.34,t+.3-o*.03,.045,Qt($r,1.9),{mode:3,seed:o/6,order:o/8,tw:0});Rn(n,e,i+s+.16,t,.75,[2.6,.5,.45],{cell:Oo,mode:2,seed:.1,order:.95,halo:1,tw:0}),n.acc[0]+=2.5,n.acc[1]+=2.5,n.acc[2]+=2.6,n.acc[3]+=3}function kE(n,e,t){let i=n.ground(e,t)-.15,s=me.stone,r=t+.5;n.y0=i,n.y1=i+2.7,n.pal=[[1,.7,.34],[1,.56,.3],$r],n.glow=1.35,Ni(n,e-2.35,e+2.35,i-.6,i+.82,t-.5,r,s,s);for(let a=0;a<11;a++){let l=e-2.1+a*.42;Ni(n,l-.1,l+.1,i+.82,i+.98,r-.16,r,s,s)}Ni(n,e-.95,e+.95,i-.3,i+1.55,t-1.05,t-.15,s,s);for(let a=0;a<5;a++){let l=e-.76+a*.38;Ni(n,l-.1,l+.1,i+1.55,i+1.7,t-.31,t-.15,s,s)}let o=[[-2.35,.5,.4,1.5,.62,me.plum],[2.35,.5,.4,1.5,.62,me.plum],[-.6,-.55,.32,2.02,.66,me.berry],[.75,-.75,.24,1.75,.5,me.teal]];for(let[a,l,c,h,u,f]of o){An(n,e+a,t+l,[[c,i-.5],[c,i+h]],7,s),An(n,e+a,t+l,[[c+.07,i+h],[0,i+h+u]],7,f,gn);let d=Math.atan2(-(e+a),Kn.z-t-l),p=e+a+Math.sin(d)*(c+.01),x=t+l+Math.cos(d)*(c+.01);Tn(n,Di,p,i+h-.34,x,.16,.28,{lit:!0,order:.6+n.R()*.2}),h>1.6&&Tn(n,Di,p,i+h-.95,x,.15,.26,{order:.45}),Li(n,[e+a,i+h+u+.22,t+l],[e+a,i+h+u+.05,t+l],[e+a+.26,i+h+u+.14,t+l],di,ur,[1.2,.35,.5]),wi(n,e+a,i+h+u-.03,e+a,i+h+u+.23,t+l,.03,Ct,me.white)}Tn(n,Di,e,i+.36,r,.5,.68,{lit:!0,order:.02,col:[2.1,1.3,.55],halo:.45});for(let[a,l]of[-1.55,-.85,.85,1.55].entries())Tn(n,Di,e+l,i+.45,r,.17,.3,{order:.15+a*.04});for(let[a,l]of[-.55,0,.55].entries())Tn(n,Di,e+l,i+1.18,t-.15,.2,.34,{lit:!0,order:.5+a*.05});for(let[a,l]of[-1.7,0,1.7].entries())V1(n,e+l,i+.5,r+.2,2.6,2.2,Qt(a===1?[1,.6,.3]:$r,.16),.5)}function HE(n,e,t){let i=n.ground(e,t)-.1;b0(n,e,t,{y:i,w:1.15,d:1.5,h:.95,rh:.62,type:"front",cols:2,rows:1,wall:me.cream,roof:me.slate,cell:Di,ww:.16,wh:.36,atticCell:Dc,pal:[$r,Fo,[1,.8,.4]]}),n.y1=i+2.7,Ni(n,e+.34,e+.82,i-.3,i+1.75,t-.2,t+.28,me.cream,null),G1(n,e+.58,i+1.75,t+.04,.29,.85,me.slate),Tn(n,Di,e+.58,i+1.35,t+.28,.17,.3,{lit:!0,order:.7,col:Qt(Fo,1.8)}),Rn(n,e+.58,i+2.66,t+.04,.28,Qt(Ns,1.5),{cell:Oo,order:.95,halo:1,tw:.25})}function GE(n,e,t,i=1,s=7){let r=Bf(i*977),o=[me.cream,me.peach,me.rose,me.mint,me.butter],a=[me.terra,me.plum,me.teal,me.berry],l=[[-1.5,.6],[-.55,1.1],[.5,.7],[1.45,1.2],[-.95,-.5],[.15,-.6],[1.1,-.4]];for(let[c,[h,u]]of l.slice(0,s).entries()){let f=.78+r()*.34,d=e+h+(r()-.5)*.2,p=t+u;b0(n,d,p,{w:f,d:.9,h:.55+r()*.3,rh:.36+r()*.12,type:c%3===1?"front":"side",cols:c%2?2:1,rows:1,wall:o[c%o.length],roof:a[c%a.length],ww:.19,wh:.24,attic:r()<.6,ov:.05,winOpts:{p:.9}})}n.y0=n.ground(e,t+1.2)-.2,n.y1=n.ground(e,t-.6)+1.2}function VE(n,e,t,i={}){let s=i.span??9,r=i.arches??4,o=e-s/2,a=v=>on+1.2+.34*Math.sin(yt(v)*Math.PI),l=s/r,c=t+.28,h=t-.28;n.y0=on,n.y1=on+2.2,n.pal=Mi;let u=v=>{let y=(v-o)/l%1,S=(y-.5)*2*1.08;return Math.abs(S)>=1?on-.2:on+(a((v-o)/s)-on-.3)*Math.sqrt(1-S*S)},f=r*9,d=-1,p=-1,x=-1,m=-1;for(let v=0;v<=f;v++){let y=o+v/f*s,S=a(v/f),M=$n(n,y,u(y),c,di,Vi,me.stone),b=$n(n,y,S,c,di,Vi,me.stone),w=$n(n,y,S,c,kf,Ct,me.stone),E=$n(n,y,S,h,kf,Ct,me.stone);v&&(n.S.quad(d,M,b,p),n.S.quad(x,w,E,m)),d=M,p=b,x=w,m=E}let g=0,_=0;for(let v=0;v<=r;v++){let y=v/r,S=o+y*s,M=a(y);if(wi(n,S,M,S,M+.62,c,.05,Ct,me.stone),Rn(n,S,M+.68,c,.1,Qt(Ns,2),{order:y*.5}),v)for(let b=1;b<6;b++){let w=b/6,E=un(g,S,w),C=un(_,M+.62,w)-Math.sin(w*Math.PI)*.2,L=Yr[(v*5+b)%Yr.length];Rn(n,E,C,c,.042,Qt(L,1.9),{mode:3,seed:(v*5+b)/7,order:un((v-1)/r,y,w)*.8+.1,tw:0,halo:.7})}g=S,_=M+.62}n.acc[0]+=6,n.acc[1]+=4.6,n.acc[2]+=2.6,n.acc[3]+=4}function WE(n,e,t){let i=n.ground(e,t),s=.78;n.y0=i,n.y1=i+1.75,n.pal=Mi,An(n,e,t,[[s,i-.3],[s,i+.12]],10,me.stone,Ct);for(let a=0;a<5;a++){let l=(a-2)*.55,c=e+Math.sin(l)*s*.86,h=t+Math.cos(l)*s*.86;wi(n,c,i+.12,c,i+1,h,.04,Ct,me.butter)}An(n,e,t,[[.3,i+.12],[.3,i+1]],6,[1.2,.85,.4],ur);let r=Math.atan2(-e,Kn.z-t),o=10;for(let a=0;a<o;a++){let l=r+(a/o-.5)*3.7,c=r+((a+1)/o-.5)*3.7,h=a%2?[.9,.25,.4]:[1,.82,.6],u=(l+c)/2;Li(n,[e+Math.sin(l)*(s+.16),i+1,t+Math.cos(l)*(s+.16)],[e+Math.sin(c)*(s+.16),i+1,t+Math.cos(c)*(s+.16)],[e,i+1.58,t],Gi(Math.sin(u),.9,Math.cos(u)),Vi,Qt(h,2.2))}wi(n,e,i+1.56,e,i+1.8,t,.035,Ct,me.butter);for(let a=0;a<9;a++){let l=r+(a/8-.5)*2.7;Rn(n,e+Math.sin(l)*(s+.17),i+.99,t+Math.cos(l)*(s+.17),.045,Qt(Yr[a%3],2),{mode:3,seed:a/9*2,order:a/12,tw:0,halo:.7})}Rn(n,e,i+1.84,t,.3,Qt(Ns,1.6),{cell:Oo,order:.9,halo:1,tw:.2}),V1(n,e,i+.6,t+s,2.2,1.7,Qt(Mi[0],.3),.5),n.acc[0]+=5,n.acc[1]+=3.4,n.acc[2]+=1.6,n.acc[3]+=3}function XE(n,e,t,i={}){let s=i.r??1.95,r=ns,o=r+s+.3;n.y0=r,n.y1=o+s,n.pal=Yr,Ni(n,e-1.85,e+1.85,on-.3,r,-33.2,t+.95,me.stone,me.stone,Ct);for(let u of[-1,1])wi(n,e+u*1.7,r,e+u*1.7,r+.55,t+.93,.04,Ct,me.stone),Rn(n,e+u*1.7,r+.62,t+.93,.085,Qt(Ns,1.8),{order:0});Ni(n,e-1.5,e+1.5,r,r+.14,t-.45,t+.5,me.stone,me.stone,Ct);for(let u of[-1,1])wi(n,e+u*1.2,r+.1,e,o,t+.22,.1,Ct,me.sky);let a=W1(n,e,o,t,-.3,s+.3);a.bb=null;let l=36,c=12;D1(a,0,0,0,s,.06,l,Ct,me.white),D1(a,0,0,0,s*.84,.04,l,Ct,me.white);for(let u=0;u<l;u++){let f=u/l*We,d=(u+.5)/l*We,p=(u+1)/l*We,x=s*.84;wi(a,Math.cos(f)*x,Math.sin(f)*x,Math.cos(d)*s,Math.sin(d)*s,0,.03,Ct,me.sky),wi(a,Math.cos(d)*s,Math.sin(d)*s,Math.cos(p)*x,Math.sin(p)*x,0,.03,Ct,me.sky)}for(let u=0;u<c;u++){let f=u/c*We,d=Math.cos(f),p=Math.sin(f),x=Yr[u%Yr.length];wi(a,0,0,d*s*.84,p*s*.84,-.01,.04,Ct,me.white),v0(a,d*(s+.04),p*(s+.04),.03,.19,8,ur,Qt(x,.5)),Rn(a,d*(s+.04),p*(s+.04),.04,.12,Qt(x,2.1),{order:u/c*.8,tw:.12,halo:.6});for(let[m,g]of[.36,.6].entries())Rn(a,d*s*g,p*s*g,.02,.04,Qt(m?Fo:$r,1.7),{mode:3,seed:g*2+u/c,order:g*.6,tw:0,halo:.7})}for(let u=0;u<l;u++){let f=(u+.5)/l*We;Rn(a,Math.cos(f)*s,Math.sin(f)*s,.02,.04,Qt(Ns,1.9),{mode:3,seed:u/l*3,order:u/l*.9,tw:0,halo:.7})}v0(a,0,0,.03,.22,10,ur,[1.3,.9,.4]),Rn(a,0,0,.05,.5,Qt(Ns,1.6),{cell:Oo,order:.5,halo:1,tw:.2});let h=n.bb;h[0]=Math.min(h[0],e-s),h[1]=Math.max(h[1],e+s),h[3]=Math.max(h[3],o+s),n.center=[e,o,t],n.acc[0]+=9,n.acc[1]+=6,n.acc[2]+=5.5,n.acc[3]+=6}function W1(n,e,t,i,s,r){let o=k1(),a=H1();return n.V.spin.push({x:e,y:t,z:i,speed:s,S:o,L:a,id:n.id,a:0}),{...n,S:o,L:a,y0:-r,y1:r,bb:null,eps:0}}function qE(n,e,t,i,s){let r=on+.02;n.y0=r-.6,n.y1=r+1.9*i,n.glow=1.6,bi(n,[e-.5*i,r,t],[e+.5*i,r,t],[e+.74*i,r+.3*i,t],[e-.74*i,r+.3*i,t],di,Ct,me.terra),wi(n,e,r+.3*i,e,r+1.85*i,t,.045*i,Ct,me.stone),Li(n,[e+.07*i*s,r+.44*i,t],[e+.85*i*s,r+.5*i,t],[e+.07*i*s,r+1.75*i,t],di,Ct,me.cream),Li(n,[e-.07*i*s,r+.5*i,t],[e-.5*i*s,r+.52*i,t],[e-.07*i*s,r+1.3*i,t],di,Ct,me.cream),Rn(n,e-.62*i*s,r+.52*i,t,.075*i,Qt(Mi[1],2),{order:.2,tw:.25}),Rn(n,e,r+1.92*i,t,.05*i,Qt(Ns,1.8),{order:.6,tw:.25}),n.V.streaks.push({x:e,z:t,hw:.5*i,H:1.5,col:[.5,.26,.08],id:n.id})}function g0(n,e,t,i,s=!1){let r=n.ground(e,t)-.05;r<on||(n.y0=r-i*1.2,n.y1=r+i*1.5,s?An(n,e,t,[[.34*i,r+.1*i],[0,r+1.5*i]],4,me.moss,Ka):An(n,e,t,[[.16*i,r+.12*i],[.46*i,r+.5*i],[.5*i,r+.85*i],[.3*i,r+1.2*i],[0,r+1.32*i]],n.layer===2?3:5,me.leaf,Ka))}var YE={cotA:{w:2.3,d:2,h:.95,rh:.62,cols:3,rows:1,door:-1,fairy:1,dormers:2,chimney:.8,wall:me.cream,roof:me.terra,pal:Mi},cotB:{w:1.9,h:1.5,rh:.8,cols:3,rows:2,door:1,dormers:1,chimney:.2,wall:me.peach,roof:me.teal},cotC:{w:2.2,d:2,h:.95,rh:.62,cols:3,rows:1,door:-1,fairy:2,dormers:2,chimney:.25,wall:me.rose,roof:me.slate,pal:Mi},town:{w:1.4,h:2.45,rh:.8,type:"front",cols:2,rows:3,door:0,wall:me.butter,roof:me.berry},pink:{w:1.7,h:1.9,rh:.75,type:"front",cols:2,rows:2,door:1,chimney:.8,wall:me.rose,roof:me.plum},roofD:{w:2.4,d:2,h:.95,rh:.66,cols:3,rows:1,door:-1,fairy:3,dormers:3,chimney:.5,wall:me.mint,roof:me.berry,pal:Mi},tall:{w:1.5,h:2.7,rh:.5,type:"hip",cols:2,rows:3,door:1,chimney:.2,wall:me.sky,roof:me.terra},blue:{w:1.7,h:1.6,rh:.7,cols:3,rows:2,door:0,dormers:1,chimney:.75,wall:me.sky,roof:me.plum},nearE:{w:2.2,d:2,h:.95,rh:.62,cols:3,rows:1,door:-1,fairy:4,dormers:2,chimney:.7,wall:me.butter,roof:me.teal,pal:Mi},hotel:{w:2.7,d:2,h:2.25,rh:.55,type:"mans",cols:5,rows:3,door:2,dormers:4,chimney:.12,wall:me.cream,roof:me.slate},narrow:{w:1.15,h:2.15,rh:.7,type:"front",cols:2,rows:3,door:0,wall:me.mint,roof:me.terra},market:{w:2.5,d:2,h:1.35,rh:.7,type:"front",cols:5,rows:1,door:2,cell:Di,wh:.62,ww:.26,wall:me.coral,roof:me.teal,pal:Mi,atticCell:Dc}},ts=n=>(e,t,i,s)=>b0(e,t,i,{...YE[n],...s}),N1=(n,e,t,i)=>GE(n,e,t,i.seed,i.n),z1=[{name:"cottage",layer:0,make:ts("cotA"),wide:[14.5,-14.5],tall:[9.2,-14.5]},{name:"quay cottage",layer:1,make:ts("cotB"),wide:[-5.3,-34.6],tall:[-1.6,-34.6]},{name:"cottage",layer:0,make:ts("cotC"),wide:[-15.5,-14.5],tall:[-9.2,-14.5]},{name:"townhouse",layer:1,make:ts("town"),wide:[6,-34.8],tall:[.6,-38,{lift:1}]},{name:"windmill",layer:2,make:UE,wide:[16.6,-52],tall:[5.4,-51]},{name:"pink house",layer:1,make:ts("pink"),wide:[-17.6,-34.6],tall:[-4.5,-34.6]},{name:"hill village",layer:2,make:N1,wide:[-10.6,-47,{seed:3}],tall:[-.9,-45,{seed:3,n:4}],reflect:!1},{name:"bridge",layer:1,make:VE,wide:[.9,-41.5],tall:[3.6,-41.5,{span:4.4,arches:3}]},{name:"cottage",layer:0,make:ts("roofD"),wide:[21.5,-15.5],tall:[-7.4,-38,{layer:1,lift:1.6}]},{name:"tall house",layer:1,make:ts("tall"),wide:[3.9,-34.6],tall:[7.6,-34.6]},{name:"clock tower",layer:1,make:zE,wide:[11.8,-35],tall:[5.9,-35.2]},{name:"blue house",layer:1,make:ts("blue"),wide:[-20.3,-34.8],tall:[-7.2,-34.8]},{name:"lighthouse",layer:1,make:FE,wide:[20.2,-30],tall:[2.4,-30]},{name:"chapel",layer:2,make:HE,wide:[-1.4,-50.5],tall:[-7.9,-45]},{name:"cottage",layer:0,make:ts("nearE"),wide:[-22,-15.5],tall:[3.2,-15.5]},{name:"observatory",layer:2,make:OE,wide:[-20.2,-52],tall:[-5.6,-52]},{name:"hotel",layer:1,make:ts("hotel"),wide:[14.6,-34.8],tall:[-2.6,-38,{lift:1.6}]},{name:"narrow house",layer:1,make:ts("narrow"),wide:[-2.9,-34.6],tall:[.9,-34.6]},{name:"tall tower",layer:2,make:BE,wide:[-4.4,-51],tall:[-2.9,-52]},{name:"hill village",layer:2,make:N1,wide:[20.8,-47,{seed:8}],tall:[9.3,-45,{seed:8,n:4}],reflect:!1},{name:"market hall",layer:1,make:ts("market"),wide:[17.7,-35],tall:[3.6,-44.5,{layer:2}]},{name:"castle",layer:2,make:kE,wide:[3.4,-52.5],tall:[1.4,-52.5]},{name:"carousel",layer:1,make:WE,wide:[-10.9,-34.2],tall:[-.2,-33.6]},{name:"big wheel",layer:1,make:XE,wide:[-14.4,-32],tall:[-4.9,-32]}],F1={wide:{base:.85,rise:[-37.5,-53],river:[.9,1.5],boats:[[-6,-29.5,1,1,1],[5,-28.2,1.1,-1,9],[13.4,-31,.9,1,10]],hills:[[-20.2,.75,4.5],[-4.4,.25,3],[3.4,1.25,5.5],[16.6,.7,4],[20.8,1.3,3.5],[-10.6,1.3,3.2],[-27,.6,6]]},tall:{base:3.2,rise:[-36.5,-47],river:[3.6,.73],boats:[[-.6,-28.6,1,1,22],[6.2,-31,.9,-1,9]],hills:[[-5.6,.5,2.2],[1.4,.9,3.2],[-2.9,.3,1.5],[5.4,1.4,1.8]]}};function $E(n,e,t){let i={tall:n,group:new gt,S:k1(),L:H1(),R:Bf(20241),bb:[],spin:[],centers:[],streaks:[],beam:null,tris:0},s=n?F1.tall:F1.wide,r=d=>{let p=n?d.tall:d.wide;return[Ff(p[0],p[1]),p[1],p[2]||{}]},o=s.hills.map(([d,p,x])=>[Ff(d,-52),p,x]),a={x:Ff(s.river[0],-36),w:s.river[1]};i.ground=(d,p)=>{if(p>-27){let v=(p+22.6+Math.sin(d*.21+1)*.5)/16.6;return v<0?on+v*4:on+.1+.95*Math.pow(Math.min(v,1.2),1.5)}if(p>-32.99)return on-.6;let x=L1(s.rise[0],s.rise[1],p),m=s.base+.25*Math.sin(d*.13+2)+.12*Math.sin(d*.41);for(let v of o)m+=v[1]*Math.exp(-(((d-v[0])/v[2])**2));let g=ns+m*x,_=Math.abs(d-a.x+(p+33)*.05)/(a.w*(1-.4*x));return _<1.5&&(g=un(on-.5,g,L1(.8,1.5,_))),g};let l=(d,p)=>({V:i,S:i.S,L:i.L,R:i.R,id:d,layer:p,ground:i.ground,y0:0,y1:1,glow:1,glass:p===2?0:1,halo:[.1,.13,.22][p],gain:[.82,1,1.15][p],eps:[.03,.05,.08][p],pal:U1,acc:[0,0,0,0],bb:null,center:null});{let d=l(P1,1);d.y0=-2.6,d.y1=.4;let p=(v,y,S,M)=>{let b=[];for(let[w,E]of y.entries()){d.layer=S(E),b.push([]);for(let C of v){let L=M(w,C,E),T=.4,R=Gi(i.ground(C-T,E)-i.ground(C+T,E),2*T,i.ground(C,E-T)-i.ground(C,E+T));b[w].push($n(d,C,L,E,w<2&&y[0]===y[1]?di:R,w<2&&y[0]===y[1]?Ct:Ka,w<2&&y[0]===y[1]?me.stone:me.leaf))}}for(let w=0;w<y.length-1;w++)for(let E=0;E<v.length-1;E++)d.S.quad(b[w][E],b[w][E+1],b[w+1][E+1],b[w+1][E])},x=[];for(let v=-54;v<=54.01;v+=1.2)x.push(v);let m=[-33,-33,-34.6,-36.2,-37.6,-39.5,-42,-45,-48,-50.5,-53,-55.5,-59];p(x,m,v=>v>-41?1:2,(v,y,S)=>v===0?Math.min(on-.3,i.ground(y,-33.01)):v===m.length-1?i.ground(y,-55.5)-1.5:i.ground(y,v===1?-33.01:S));let g=[];for(let v=-36;v<=36.01;v+=2)g.push(v);let _=[-24.5,-22.4,-21,-19,-16.5,-13.5,-10,-6];d.layer=0,p(g,_,()=>0,(v,y,S)=>i.ground(y,S))}for(let[d,p]of z1.entries()){let[x,m,g]=r(p),_=g.layer??p.layer,v=l(d,_);v.bb=i.bb[d]=[1e9,-1e9,1e9,-1e9,-1e9],p.make(v,x,m,g);let y=v.bb,S=(y[0]+y[1])/2,M=(y[2]+y[3])/2,b=y[1]-y[0],w=y[3]-y[2];i.centers[d]=v.center?new D(...v.center):new D(S,Math.max(M,v.y0+w*.45),y[4]);let E=Math.max(1,v.acc[3]),C=[v.acc[0]/E,v.acc[1]/E,v.acc[2]/E],L=Math.max(C[0],C[1],C[2],.01),T=[C[0]/L,C[1]/L,C[2]/L];v.L.add(_0,S,M+w*.05,y[4]+.12+v.eps,Math.max(b*1.9,2.4),Math.max(w*1.6,2.4),Qt(T,.03),d,0,1,1,0,0,12,v.R()),_===1&&m>-36&&p.reflect!==!1&&i.streaks.push({x:S,z:y[4],hw:Math.max(b*.5,.7),H:Math.max(1.2,y[3]-on),col:Qt(T,.62),id:d})}{let d=Bf(77),p=z1.map((g,_)=>{let v=r(g);return{i:_,p:v,layer:v[2].layer??g.layer}}),x=(g,_)=>{let v=P1,y=4.5;for(let S of p)if(S.layer===_){let M=Math.abs(S.p[0]-g);M<y&&(y=M,v=S.i)}return v},m=n?.5:1;for(let g=0;g<26;g++){let _=(d()-.5)*46*m,v=-53+d()*9,y=l(x(_,2),2);g0(y,_,v,.5+d()*.45,d()<.45)}for(let g=0;g<16;g++){let _=(d()-.5)*38*m,v=-37.4-d()*1.6,y=l(x(_,1),1);g0(y,_,v,.8+d()*.5,d()<.3)}for(let g=0;g<12;g++){let _=(d()-.5)*30*m,v=-21.6+d()*3.6,y=l(x(_,0),0);g0(y,_,v,.55+d()*.4,d()<.35)}for(let[g,_,v,y,S]of s.boats)qE(l(S,1),Ff(g,_),_,v,y);for(let g=-18*m;g<=18*m+.01;g+=1.85){if(i.ground(g,-33.3)<ns-.05)continue;let _=l(x(g,1),1);_.y0=ns,_.y1=ns+1,wi(_,g,ns,g,ns+.62,-33.25,.035,Ct,me.stone),Rn(_,g,ns+.68,-33.25,.085,Qt(Ns,1.8),{order:0});let v=l(Of,1);for(let y=1;y<5;y++){let S=y/5;if(i.ground(g+1.85,-33.3)<ns-.05)break;Rn(v,g+S*1.85,ns+.62-Math.sin(S*Math.PI)*.16,-33.25,.036,Qt(Yr[Math.abs(y+Math.round(g*3))%5],1.9),{mode:3,seed:(g+S*1.85)*.35,order:.5+g/80,tw:0,halo:.7})}}}let c=(d,p=0)=>(d.castShadow=d.receiveShadow=!1,d.renderOrder=p,i.group.add(d),d),h=(d,p,x,m,g,_,v)=>{let y=new Mt;return y.setAttribute("position",new Oe(v?[d,x,g,p,x,g,p,m,g,d,m,g]:[d,x,_,p,x,_,p,x,g,d,x,g],3)),y.setAttribute("uv",new Oe([0,0,1,0,1,1,0,1],2)),y.setIndex([0,1,2,0,2,3]),y},u=(d,p,x)=>{e.uCam.value.setFromMatrixPosition(x.matrixWorld),i.group.worldToLocal(e.uCam.value)};c(new Dt(h(-95,95,on-2.5,11,-59.6,0,!0),t.band),-7);let f=c(new Dt(h(-95,95,on,0,-59.5,-4,!1),t.water));f.onBeforeRender=u,c(new Dt(i.S.geometry(),t.solid)),i.tris+=i.S.tris+4;{let d=[],p=[],x=[],m=[],g=[],_=[],v=Bf(5);for(let[M,b]of i.streaks.entries()){let w=v();for(let[E,C]of[[-1,0],[1,0],[1,1],[-1,1]])d.push(b.x,on,b.z),p.push(b.x,b.z,b.hw,b.H),x.push(E,C),m.push(b.col[0],b.col[1],b.col[2]),g.push(b.id,w);_.push(M*4,M*4+1,M*4+2,M*4,M*4+2,M*4+3)}let y=new Mt;y.setAttribute("position",new Oe(d,3)),y.setAttribute("aBase",new Oe(p,4)),y.setAttribute("aQ",new Oe(x,2)),y.setAttribute("aColor",new Oe(m,3)),y.setAttribute("aMisc",new Oe(g,2)),y.setIndex(_);let S=c(new Dt(y,t.streak),-3);S.frustumCulled=!1,S.onBeforeRender=u,i.tris+=_.length/3}c(new Dt(i.L.geometry(),t.light),-2),i.tris+=i.L.count*2;for(let d of i.spin){d.node=new gt,d.node.position.set(d.x,d.y,d.z);let p=new Dt(d.S.geometry(),t.solid),x=new Dt(d.L.geometry(),t.light);p.castShadow=p.receiveShadow=x.castShadow=x.receiveShadow=!1,x.renderOrder=-2,d.node.add(p,x),i.group.add(d.node),i.tris+=d.S.tris+d.L.count*2}if(i.beam){let d=new Mt;d.setAttribute("position",new Oe(new Array(24).fill(0),3)),d.setAttribute("aB",new Oe([0,-1,1,0,1,1,1,1,1,1,-1,1,0,-1,-1,0,1,-1,1,1,-1,1,-1,-1],3)),d.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);let p=c(new Dt(d,t.beam),-1);p.frustumCulled=!1,p.onBeforeRender=()=>{t.beam.uniforms.uLamp.value.set(i.beam.x,i.beam.y,i.beam.z),t.beam.uniforms.uBeamId.value=i.beam.id},i.tris+=4}return i}function X1(){let n={uOn:{value:new Float32Array(hr)},uPulse:{value:new Float32Array(hr)},uTime:{value:0},uBeam:{value:0},uFlash:{value:new D},uTown:{value:0},uCam:{value:new D(0,Kn.y,Kn.z)},uMoonTan:{value:.24}},e={side:Vn},t={solid:Qa(bE,ME,{uOn:n.uOn,uPulse:n.uPulse,uFlash:n.uFlash},e),light:Qa(wE,SE,{uOn:n.uOn,uPulse:n.uPulse,uTime:n.uTime,uBeam:n.uBeam,uGlass:{value:new D(.03,.042,.09)},uAtlas:{value:_E()}},{...m0,...e}),water:Qa(EE,TE,{uCam:n.uCam,uTime:n.uTime,uTown:n.uTown,uFlash:n.uFlash,uMoonTan:n.uMoonTan}),streak:Qa(AE,RE,{uCam:n.uCam,uOn:n.uOn,uPulse:n.uPulse,uTime:n.uTime},{...m0,...e}),band:Qa(CE,PE,{uTown:n.uTown,uFlash:n.uFlash},{transparent:!0,depthWrite:!1,fog:!1,...e}),beam:Qa(IE,LE,{uLamp:{value:new D},uBeam:n.uBeam,uOn:n.uOn,uBeamId:{value:0}},{...m0,...e})},i=n.uOn.value,s=n.uPulse.value,r=new gt;r.name="city";let o={},a=new Map,l=null,c=0,h=[NaN,NaN,NaN,NaN,NaN],u={lo:0,hi:.1,side:.3,far:!0},f=new D,d=new _t,p=new _t;function x(M){let b=M?"tall":"wide";l&&l.tall===M||(l&&r.remove(l.group),l=o[b]||(o[b]=$E(M,n,t)),r.add(l.group))}let m=(M,b,w)=>{let E=Kn.y+Math.tan(M*Yn)*(Kn.z-b);return Math.atan2(cr.y+w*(E-cr.y)-Kn.y,Kn.z-cr.z-w*(b-cr.z))};function g(M){let b=X.camera,w=Ht||{},E=Kn.y,C=Kn.z,L=-.24,T=15*Yn,R=1.78;if(b&&(b.getWorldPosition(f),E=f.y,C=f.z,b.getWorldDirection(f),L=Math.asin(yt(f.y,-1,1)),T=(b.fov||30)*Yn/2,R=b.aspect||R),!M&&E===h[0]&&C===h[1]&&L===h[2]&&T===h[3]&&R===h[4])return;h[0]=E,h[1]=C,h[2]=L,h[3]=T,h[4]=R;let P=l.tall?I1.tall:I1.wide,F=Math.max(1,C-(w.wallZ??pE)),H=Math.atan2((w.sill??fE)-E,F),B=Math.min(Math.atan2((w.winTop??dE)-E,F),L+T)-.008,Q=Math.tan(yt(B-L,-T,T)),Z=Math.atan2(Math.tan(T)*R,Math.max(.2,Math.cos(L)-Q*Math.sin(L))),ee=Math.max(4*Yn,Math.min(Z,Math.atan2(mE,Math.max(1,F-.35)))-.4*Yn),re=yt(Math.min(Math.max((B-H)/((P.top-P.bot)*Yn),P.minV),Math.tan(ee)/Math.tan(P.half*Yn)),P.min,P.max),ve=m(P.bot,-15,re),Ne=m(P.top,cr.z,re),K=yt((B-H-Ne+ve)*.2,0,1.6*Yn),_e=yt(Math.min(H-ve+K,B-Ne)+P.bias*Yn,-.7,.2);u.hi=B-2.4*Yn,u.lo=Math.min(Ne+_e+1.2*Yn,u.hi-2.5*Yn),u.far=Ne+_e+1.2*Yn<u.hi-1.5*Yn,u.side=Math.max(3*Yn,ee-3.5*Yn),d.makeTranslation(0,E,C).multiply(p.makeRotationX(_e)).multiply(p.makeTranslation(0,cr.y-Kn.y,cr.z-Kn.z)).multiply(p.makeScale(re,re,re)).multiply(p.makeTranslation(0,-cr.y,-cr.z)),d.decompose(r.position,r.quaternion,r.scale)}function _(M){let b=a.get(M);b&&(a.delete(M),b.stop())}function v(M,b=1.15){_(M);let w=dt(b,(E,C)=>{if(a.get(M)!==w)return;i[M]=Math.min(1,C*1.12);let L=yt((C-.22)/.78);s[M]=Math.pow(Math.sin(L*Math.PI),1.4)},st.lin);return a.set(M,w),w.then(()=>{a.get(M)===w&&(a.delete(M),i[M]=1,s[M]=0)})}let y={group:r,total:lr,get lit(){return c},setLit(M,b=!0){M=yt(Math.round(+M||0),0,lr);for(let w=0;w<lr;w++){let E=w<M?1:0;b||E===0||i[w]===1?(_(w),i[w]=E,s[w]=0):a.has(w)||v(w,.8)}c=M,b&&(n.uTown.value=c/lr,i[Of]=c===lr?1:0)},lightNext(){return c>=lr?Promise.resolve():v(c++)},target(M,b=new D){let w=l.centers[yt(M|0,0,lr-1)];return g(),r.updateWorldMatrix(!0,!1),b.copy(w).applyMatrix4(r.matrixWorld)},fireworks(M=6){let b=X.reduced||X.tier===0,w=.05,E=0,C=[];return dt(M,(L,T)=>{let R=T*M;for(;R>=w&&w<M-1.7;)C.push(S(E++,w,b)),w+=(E<3?.3:te(.3,.62))*(b?1.5:1)*(u.side<9*Yn?1.5:1);for(let P=C.length-1;P>=0;P--)R>=C[P].t&&(n.uFlash.value.addScaledVector(C[P].c,.07),C.splice(P,1))},st.lin)},update(M,b){if(n.uTime.value=b,n.uBeam.value=b*.75%We,n.uFlash.value.multiplyScalar(Math.exp(-M*4.5)),n.uTown.value+=(c/lr-n.uTown.value)*Math.min(1,M*1.5),i[Of]+=((c===lr?1:0)-i[Of])*Math.min(1,M*.8),!!l){g();for(let w of l.spin){let E=i[w.id];E>0&&(w.a+=M*w.speed*E*E,w.node.rotation.z=w.a)}}},setLayout(M){x(!!(M&&M.portrait)),g(!0),M&&M.moonX!=null&&(n.uMoonTan.value=M.moonX/62)},get tris(){return l?l.tris:0}};function S(M,b,w){g();let E=nn([[2.7,1.7,.5],[2.7,.7,1.4],[.6,2.4,2.1],[1.6,.9,2.9],[2.5,2.2,1.7],[2.9,.85,.3],[.8,2.6,.8]]),C=r.scale.x,L=u.far?44:30,T=(M%2?-1:1)*te(.08,1)*u.side,R=un(u.lo,u.hi,te(0,1)),P=L*Math.sin(T)*Math.cos(R),F=h[0]+L*Math.sin(R),H=h[1]-L*Math.cos(T)*Math.cos(R),B=.55,Q=M%5,Z=w?18:Q===3?24:30,ee=te(3.4,5.2)*C*L/44;for(let ve=0;ve<6;ve++){let Ne=ve/6;ct.emit({x:P+te(-.05,.05),y:F-(1-Ne)*(1-Ne)*5.5*C,z:H,vy:.6,life:.32,size:.42*C,glyph:"spark",r:2.2,gg:1.8,b:1.1,add:1,delay:Ne*B,rot:te(We)})}ct.emit({x:P,y:F,z:H,life:.3,size:5*C,glyph:"dot",r:E[0],gg:E[1],b:E[2],a:.14,add:1,delay:B,fadeIn:.15});let re=Q===2?nn([[2.6,2.3,1.8],[2.7,.7,1.4],[.6,2.4,2.1]]):E;for(let ve=0;ve<Z;ve++){let Ne=te(We),K=te(-1,1),_e=Math.sqrt(1-K*K),He=Math.cos(Ne)*_e,Je=K,de=Math.sin(Ne)*_e,qe=ee*te(.82,1.05),Xt=-1.3,et=1.55,pt=te(1.15,1.6),bt=ve%2?re:E;Q===1&&(He=Math.cos(ve/Z*We),Je=Math.sin(ve/Z*We),de=te(-.15,.15),qe=ee*.95),Q===3&&(Xt=-2.6,et=1.1,pt=te(1.6,2.1),bt=[2.6,1.7,.55],qe*=.8),ct.emit({x:P,y:F,z:H,vx:He*qe,vy:Je*qe+.5,vz:de*qe*.6,g:Xt,drag:et,life:pt,size:te(.5,.85)*C*L/44,glyph:"spark",r:bt[0],gg:bt[1],b:bt[2],add:1,delay:B,rot:te(We),spin:te(-3,3),fadeIn:.04})}if(Q===3&&!w)for(let ve=0;ve<8;ve++){let Ne=te(We),K=te(1.2,2.6)*C;ct.emit({x:P+Math.cos(Ne)*K,y:F+Math.sin(Ne)*K*.7-.8,z:H,life:.3,size:.5*C,glyph:"star",r:2.6,gg:2.4,b:2,add:1,delay:B+te(.7,1.3),rot:te(We)})}return{t:b+B,c:new D(E[0],E[1],E[2])}}return x(!1),g(!0),y}var ZE={portrait:!1,potX:0,potZ:.2,boboX:-1.02,boboZ:.18,boboRy:.45,boboAsk:[-.74,-.08],boboStir:[-.78,.2],boboGift:[-1,.3],lampX:[-1.5,0,1.5],moonX:15,moonY:13.5,friend:{x:0,z:-.74,s:1},row:{cx:0,z:-.74,zOdd:-.8,dx:.71,width:3.1,s:.86,max:5,boboGap:.3,boboZ:.32,pad:.14,minHw:1.8,boboIn:.36},titleRow:{cx:0,dx:.71,s:.86},plateDz:.56,tray:{z:[.84],x0:-.17,dx:.4,max:6,perRow:6},fix:{z:.84,x0:0,dx:.5},gift:{x:0,z:.34},sill:[-.78,.78,-1.14,1.14,-1.5,1.5,-1.86,1.86,-2.22,2.22,-2.56,2.56],shots:{main:{lx:0,ly:.42,lz:0,elev:.34,azim:0,hw:1.7,hh:1.1,fov:30,oy:-.02},title:{lx:0,ly:.62,lz:-.2,elev:.22,azim:-.1,hw:1.9,hh:1.02,fov:30,oy:-.16},ask:{lx:-.16,ly:.52,lz:-.45,elev:.25,azim:.05,hw:1.16,hh:.8,fov:30,oy:-.1},stir:{lx:-.1,ly:.16,lz:.12,elev:.84,azim:0,hw:1.12,hh:.7,fov:30,oy:.04},taste:{lx:-.12,ly:.44,lz:-.1,elev:.32,azim:-.04,hw:1.4,hh:.98,fov:30,oy:-.03},share:{lx:0,ly:.44,lz:-.25,elev:.3,azim:0,hw:1.95,hh:1.02,fov:30,oy:-.06},town:{lx:0,ly:1.5,lz:-3,elev:.05,azim:0,hw:3.1,hh:1.35,fov:30,oy:0},party:{lx:0,ly:.52,lz:-.25,elev:.27,azim:0,hw:2.05,hh:1.1,fov:30,oy:-.08},gift:{lx:-.2,ly:.4,lz:.1,elev:.34,azim:0,hw:1.3,hh:.8,fov:30,oy:-.04}}},JE={portrait:!0,potX:.14,potZ:.1,boboX:-.5,boboZ:.16,boboRy:.5,boboAsk:[-.42,-.1],boboStir:[-.46,.2],boboGift:[-.46,.3],lampX:[-.72,.06,.84],lampY:.8,moonX:3.2,moonY:22,friend:{x:.16,z:-.72,s:1},row:{cx:.2,z:-.74,zOdd:-.78,dx:.56,width:1.72,s:.8,max:4,boboGap:.1,boboZ:.36,pad:.05,minHw:.7,boboIn:.32},titleRow:{cx:.27,dx:.44,s:.64},plateDz:.5,tray:{z:[.7,.99],x0:.04,dx:.44,max:6,perRow:3,stagger:.11},fix:{z:.86,x0:.06,dx:.46},gift:{x:.1,z:.36},sill:[-.5,.82,-.86,1.18,-1.22,1.54,-1.58,1.9,-1.94,2.26,-2.3,2.6],shots:{main:{lx:.04,ly:.5,lz:.05,elev:.46,azim:0,hw:.82,hh:1.2,fov:38,oy:-.3},title:{lx:.04,ly:.6,lz:0,elev:.42,azim:-.06,hw:.86,hh:1.3,fov:38,oy:-.22},pick:{lx:.04,ly:.3,lz:.3,elev:.62,azim:0,hw:.84,hh:1.2,fov:38,oy:-.2},ask:{lx:-.06,ly:.5,lz:-.4,elev:.4,azim:.04,hw:.7,hh:1,fov:38,oy:-.2},stir:{lx:-.08,ly:.1,lz:.12,elev:.86,azim:0,hw:.76,hh:.9,fov:38,oy:-.16},taste:{lx:-.02,ly:.45,lz:-.2,elev:.42,azim:-.04,hw:.82,hh:1.05,fov:38,oy:-.12},share:{lx:.1,ly:.5,lz:-.3,elev:.44,azim:0,hw:1,hh:1.3,fov:38,oy:-.24},town:{lx:0,ly:1.7,lz:-3,elev:.1,azim:0,hw:1.5,hh:1.6,fov:38,oy:0},party:{lx:.1,ly:.52,lz:-.3,elev:.42,azim:0,hw:1.02,hh:1.3,fov:38,oy:-.22},gift:{lx:-.08,ly:.36,lz:.25,elev:.46,azim:0,hw:.72,hh:1,fov:38,oy:-.1}}},M0=n=>n?JE:ZE;function q1(n,e){let t=n.row,i=Math.min(t.dx,t.width/e),s=t.s*i/t.dx;return Array.from({length:e},(r,o)=>[t.cx+(o-(e-1)/2)*i,o%2?t.zOdd:t.z,s])}function Y1(n,e){let t=n.row,i=e[0],s=e[e.length-1],r=i[0]-i[2]*.34-t.boboGap-.3,o=r-t.boboIn,a=s[0]+s[2]*.36;return{bobo:[r,t.boboZ],lx:(o+a)/2,hw:Math.max(t.minHw,(a-o)/2+t.pad)}}function $1(n,e,t){let i=n.tray,s=Math.ceil(t/i.perRow),r=Math.ceil(t/s),o=Math.floor(e/r),a=Math.min(r,t-o*r),l=e-o*r,c=s===1?[(i.z[0]+i.z[i.z.length-1])/2]:i.z,h=s>1&&t-r===r?(o?1:-1)*(i.stagger||0):0;return{x:i.x0+(l-(a-1)/2)*i.dx+h,z:c[Math.min(o,c.length-1)]}}var Bo=new Set,zc=new D,Hf={},w0=null;function Z1(n){n.at?n.at(zc):n.obj.getWorldPosition(zc),zc.y+=n.dy,Mo(zc,Hf);let e=Math.max(n.min,n.r*2*af(zc));Math.abs(e-n.size)>1&&(n.size=e,n.el.style.width=n.el.style.height=e.toFixed(0)+"px"),n.el.style.transform=`translate(${(Hf.x-n.size/2).toFixed(1)}px, ${(Hf.y-n.size/2).toFixed(1)}px)`,n.el.style.visibility=Hf.behind?"hidden":""}var pi={list:Bo,add({id:n,obj:e=null,at:t=null,r:i=.2,dy:s=0,min:r=72,tag:o=null,label:a="",onTap:l}){w0=w0||document.getElementById("hits");let c=document.createElement("button");c.type="button",c.className="hit",c.dataset.id=n,a&&c.setAttribute("aria-label",a),o&&(c.innerHTML=`<svg class="tag ${o.cls||""}"><use href="#i-${o.icon}"/></svg>`);let h={id:n,el:c,obj:e,at:t,r:i,dy:s,min:r,size:0,on:!0,onTap:l},u=0,f=d=>{h.on&&h.onTap&&h.onTap(h,d)};return c.addEventListener("pointerdown",d=>{d.button>0||(u=performance.now(),f(d))}),c.addEventListener("click",d=>{performance.now()-u>700&&f(d)}),c.addEventListener("contextmenu",d=>d.preventDefault()),h.remove=()=>{Bo.delete(h),c.remove()},h.enable=d=>{h.on=d,c.disabled=!d},h.glow=d=>c.classList.toggle("glow",!!d),w0.appendChild(c),Bo.add(h),Z1(h),h},update(){for(let n of Bo)Z1(n)},clear(){for(let n of[...Bo])n.remove()},get(n){for(let e of Bo)if(e.id===n)return e;return null},enableAll(n){for(let e of Bo)e.enable(n)}};var J={L:null,K:null,sky:null,city:null,pot:null,bobo:null,friends:new Map,live:new Set,toys:new Map,things:new Set,shot:"title",dim:0},Ot=(n=0,e=0,t=0)=>new D(n,e,t);function j1(){let n=X.scene;J.L=M0(X.portrait),J.K=T1(),J.sky=A1(),J.city=X1(),n.add(J.K.group,J.sky.group,J.city.group),J.pot=Ha(Q1()),n.add(J.pot.group),J.bobo=f1(W.hat),n.add(J.bobo.root),ct.init(),J.city.setLit(W.town,!0),J1(),Fc(!0),J.exposure=X.renderer.toneMappingExposure,ju((e,t)=>{J.K.update(e,t),J.city.update(e,t),J.pot.update(e,t),J.bobo.update(e,t);for(let i of J.live)i.update(e,t);for(let i of J.things)i.userData.update&&i.userData.update(e,t);for(let i of J.toys.values())i.userData.update&&i.userData.update(e,t);ct.update(e)}),of(()=>{pi.update(),oe.update()}),rx(()=>{let e=M0(X.portrait);oe.orient(X.portrait),e!==J.L&&(J.L=e,J.frame=null,J1(),Fc(!0),J.onLayout&&J.onLayout(),hi.set(e.shots[J.shot]||e.shots.main))}),oe.orient(X.portrait)}var Q1=()=>(Or.find(n=>n.id===W.pot)||Or[0]).c;function ko(){J.bobo.setHat(W.hat),J.pot.setColor(Q1())}function J1(){let n=J.L;J.K.setLayout(n),J.sky.setLayout(n),J.city.setLayout&&J.city.setLayout(n),J.pot.group.position.set(n.potX,0,n.potZ),J.bobo.place(n.boboX,n.boboZ,n.boboRy)}function Nn(n,e=.9,t=null){let i=J.L.shots[n]||J.L.shots.main;return J.shot=n,J.frame=t,hi.go(t?{...i,lx:t.lx,hw:t.hw}:i,e)}function K1(n){J.shot=n,hi.set(J.L.shots[n]||J.L.shots.main)}function jE(n){let e=J.friends.get(n);return e||(e=Ef(n),e.id=n,e.root.visible=!1,X.scene.add(e.root),J.friends.set(n,e)),e}function Uc(n,e,t,i=1,s=0){let r=jE(n);return r.reset(),r.place(e,t,i),J.live.add(r),r.popIn(s),r}function Oc(n,e=!1){if(n){if(e){n.root.visible=!1,J.live.delete(n);return}n.popOut().then(()=>J.live.delete(n))}}function ey(){for(let n of[...J.live])n.root.visible=!1,n.reset();J.live.clear()}function Gf(n,e,t,i,s=.6){let r=n.root.position.x,o=n.root.position.z,a=n.size||1;return dt(s,l=>{n.place(un(r,e,l),un(o,t,l),un(a,i,l))},st.io3)}function S0(n,e=Ot()){return e.set(J.L.sill[n%J.L.sill.length],Ht.sill+.036,Ht.wallZ+.19)}function Fc(n){W.toys.forEach((e,t)=>{let i=J.toys.get(e);i||(i=qa(e),X.scene.add(i),J.toys.set(e,i)),S0(t,i.position),i.rotation.y=t%2?-.25:.25,i.scale.setScalar(1)});for(let[e,t]of J.toys)W.toys.includes(e)||(X.scene.remove(t),J.toys.delete(e))}function ty(n,e){let t=J.toys.get(n);t&&t!==e&&X.scene.remove(t),J.things.delete(e),J.toys.set(n,e),Fc()}function is(n,e,t,i,s=1){return n.position.set(e,t,i),n.scale.setScalar(s),X.scene.add(n),J.things.add(n),n}function fr(n){n&&(X.scene.remove(n),J.things.delete(n))}function ny(){for(let n of[...J.things])fr(n)}var E0=n=>wf(n),Bc=n=>Sf(n);function kc(n,e=1,t=.4,i=0){return n.scale.setScalar(.001),dt(t+i,(s,r)=>{let o=yt((r*(t+i)-i)/t);n.scale.setScalar(Math.max(.001,e*st.outBack(o)))},st.lin)}function ss(n,e=.25){let t=n.scale.x;return dt(e,i=>n.scale.setScalar(Math.max(.001,t*(1-i))),st.in2).then(()=>fr(n))}function T0(n,e=.45){let t=n.position.x,i=n.rotation.z;return dt(e,(s,r)=>{let o=Math.sin(r*We*3)*(1-r);n.position.x=t+o*.035,n.rotation.z=i+o*.22},st.lin).then(()=>{n.position.x=t,n.rotation.z=i})}function Vf(n,e=.12,t=.32){let i=n.position.y;return dt(t,(s,r)=>{n.position.y=i+Math.sin(r*Math.PI)*e},st.lin).then(()=>{n.position.y=i})}function zn(n,e,{dur:t=.55,height:i=.5,spin:s=0,scale:r=null,ease:o=st.io2,flow:a=!0}={}){let l=n.position.clone(),c=n.scale.x,h=n.rotation.z;return(a?Da:dt)(t,(f,d)=>{n.position.lerpVectors(l,e,f),n.position.y+=Math.sin(f*Math.PI)*i,s&&(n.rotation.z=h+f*s),r!=null&&n.scale.setScalar(un(c,r,f))},o)}function iy(n,e=26){let t=J.pot.mouth(Ot());t.y+=.34;for(let i=0;i<3;i++)dt(.1+i*.16,null).then(()=>ct.burst("crumb",Ot(t.x+te(-.1,.1),t.y,t.z+te(-.1,.1)),{n:Math.round(e/3),color:n}))}var rs=(n,e=0,t=Ot())=>(n.getWorldPosition(t),t.y+=e,t),tl=n=>Ur[n]?Ur[n].c:16777215;function Hc(n){J.dim=n,X.renderer.toneMappingExposure=J.exposure*(1-n*.62)}var P0={};Ay(P0,{buildChest:()=>R0,buildGift:()=>A0,buildPlate:()=>QE,buildSpoon:()=>C0,buildStar:()=>Wf,starGeometry:()=>sy});var Gc=null;function sy(){if(Gc)return Gc;let n=new Gn;for(let e=0;e<10;e++){let t=e/10*We+Math.PI/2,i=e%2?.47:1;n[e?"lineTo":"moveTo"](Math.cos(t)*i,Math.sin(t)*i)}return n.closePath(),Gc=new ws(n,{depth:.22,bevelEnabled:!0,bevelThickness:.14,bevelSize:.16,bevelSegments:4,curveSegments:3}),Gc.center(),Gc}function Wf(n=.12,e=1){let t=new tn({color:16761375,roughness:.25,clearcoat:1,clearcoatRoughness:.1,emissive:16752640,emissiveIntensity:.55*e});return z(sy(),t,{s:n/1.16})}function A0(n=16735631,e=16765503){let t={group:new gt,t:0,shake:0},i=O.gloss(n,{rough:.45,coat:.5}),s=O.gloss(e,{rough:.3,coat:.8});t.body=Fe([z(new pn(.34,.25,.34,3,.03),i,{y:.125}),z(U.box(.07,.252,.345),s,{y:.125}),z(U.box(.345,.252,.07),s,{y:.125})]),t.lid=Fe([z(new pn(.38,.09,.38,3,.03),i,{y:.045}),z(U.box(.075,.094,.385),s,{y:.045}),z(U.box(.385,.094,.075),s,{y:.045})],{y:.24});for(let r of[-1,1])t.lid.add(z(U.torus(.062,.026,18,8),s,{x:r*.07,y:.135,rz:r*.5,sy:.8}));return t.lid.add(z(U.ball(.04),s,{y:.11})),t.inner=z(U.box(.3,.01,.3),new Zt({color:new ye(3,2.4,1)}),{y:.245,shadow:!1}),t.inner.visible=!1,t.group.add(t.body,t.lid,t.inner),t.update=(r,o)=>{t.t+=r;let a=t.shake>0?Math.sin(t.t*34)*t.shake:Math.sin(t.t*2.2)*.03;t.group.rotation.z=a*.22,t.shake=Math.max(0,t.shake-r*1.6)},t}function R0(){let n={group:new gt,t:0,shake:0,openK:0},e=new tn({map:zr("oak",1,.6),color:12085810,roughness:.7,clearcoat:.3,clearcoatRoughness:.4}),t=O.gloss(16763196,{rough:.28,coat:.8});n.body=Fe([z(new pn(.52,.26,.36,3,.03),e,{y:.13})]);for(let s of[-.19,.19])n.body.add(z(U.box(.06,.266,.366),t,{x:s,y:.13}));n.body.add(z(U.box(.526,.04,.366),t,{y:.25})),n.glow=z(U.box(.46,.01,.3),new Zt({color:new ye(3.2,2.5,1)}),{y:.262,shadow:!1}),n.glow.visible=!1,n.lid=new gt,n.lid.position.set(0,.262,-.18);let i=(s,r)=>{let o=new Gn;o.moveTo(s,0),o.absarc(0,0,s,0,Math.PI,!1),o.lineTo(s,0);let a=new ws(o,{depth:r,bevelEnabled:!1,curveSegments:20});return a.translate(0,0,-r/2),a.rotateY(Math.PI/2),a};n.lid.add(z(i(.18,.52),e,{z:.18}));for(let s of[-.19,.19])n.lid.add(z(i(.186,.06),t,{x:s,z:.18}));return n.lid.add(z(new pn(.09,.1,.04,2,.012),t,{y:0,z:.36}),z(U.ball(.016),O.gloss(5913122),{y:-.01,z:.385,shadow:!1})),n.group.add(n.body,n.glow,n.lid),n.setOpen=s=>{n.openK=s,n.lid.rotation.x=-s*1.9,n.glow.visible=s>.05},n.update=(s,r)=>{n.t+=s,n.group.rotation.z=n.shake>0?Math.sin(n.t*30)*n.shake*.12:0,n.shake=Math.max(0,n.shake-s*1.4)},n}function C0(n=15764028){let e=O.matte(14262363,.6);return Fe([z(U.capsule(.012,.2,8),e,{x:.13,rz:Math.PI/2}),z(U.ball(.05,.016,.038,14),e,{}),z(U.ball(.04,.016,.03,12),O.gloss(n,{rough:.2}),{y:.008,shadow:!1,name:"sip"})])}function QE(n=.2){return z(U.lathe([[0,0],[n*.62,0],[n*.7,.012],[n,.034],[n,.044],[n*.68,.024],[0,.02]],32),O.gloss(16643818,{rough:.25,coat:.8}),{receive:!0})}var ot={token:0,mode:"boot",step:-1,O:null,hintN:0,awake:null,toldMemory:!1,played:!1},KE=n=>document.getElementById(n),I0=n=>{if(n!==ot.token)throw new La};async function Fn(n){let e=ot.token,t=await n;return I0(e),t}var L0=n=>new Promise(e=>{n.onTap=()=>e(n)}),Cn=(n,e,t)=>Ot(n,e,t),Xf=n=>n===J.bobo?{at:e=>n.headPos(e),r:.25}:{at:e=>n.headPos(e),r:.3*(n.size||1)};function eT(n){return n==="bobo"?J.bobo:n==="narrator"?null:J.friends.get(n)||null}function ay(n){return n==="narrator"?"":n==="bobo"?W.lang==="zh"?"\u6CE2\u6CE2":"Bobo":Xr(To(n))}var tT=n=>yt(.7+[...n].length*(W.lang==="zh"?.2:.06),1.1,5);async function Be(n,{wait:e=!0,pad:t=.12}={}){let i=f0[n];if(!i)return;let s=S1(n),r=oe.caption(ay(i.who),s),o=await Fn(nt.say(n)),a=o.silent?o.dur?Math.max(1,o.dur*.75):tT(s):o.dur,l=eT(i.who);ot.mouth&&(ot.mouth.cancel(),ot.mouth=null),l&&l.root.visible&&(ot.mouth=l.speak(o.silent?"":o.env,a));let c=zt(a+t).then(()=>oe.captionOff(r));e?await c:Wn(c)}var nT=()=>Be("n.praise."+(1+Math.floor(te(6))),{wait:!1});function Si(n,e){let t=ot.token,i=++ot.hintN;Ks(n).then(()=>{t===ot.token&&i===ot.hintN&&_i.speed>0&&e()})}function xs(){ot.hintN++,oe.hand(null);for(let n of pi.list)n.glow(!1)}function Vc(n){ot.step=n,oe.track(n),n>=0&&n<5&&pe.fx.step(n)}async function D0(n,e){let t=Mo(n,{});pe.fx.star(W.jar),ct.burst("star",n,{n:12}),kp(1);let i=e&&W.orders<3?Be("n.star."+e):null;i&&i.catch(()=>{}),await Fn(oe.flyStar(t.x,t.y)),oe.jar(!0),pe.fx.ding(W.jar),i&&await i}function ly(){let n=J.L,e=J.pot,t=J.bobo;pi.clear(),oe.clearOrder(),ny(),ct.clear(),e.group.visible=!0,e.clear(),e.body.rotation.z=0,e.body.position.y=0,e.lid.position.set(0,1.6,0),e.lid.rotation.set(0,0,0),J.K.heat=0,J.K.party=0,pe.sizzle(!1),Qe.setBase(1),t.reset(),t.place(n.boboX,n.boboZ,n.boboRy),t.root.rotation.z=0,ko(),Hc(0),ot.O=null}function cy(){ly(),ey()}function qf(){ot.mode="title",ot.step=-1,cy(),K1("title");let n=J.L,e=Lr(sr()).slice(0,3),t=n.titleRow;[-1,0,1].forEach((i,s)=>{if(e[s]){let r=Uc(e[s],t.cx+i*t.dx,i?n.row.zOdd:n.row.z,t.s,.3+s*.25);r.setMood("happy"),Ks(1.2+s*.5).then(()=>{ot.mode==="title"&&r.wave(1.6,s%2?1:-1)})}}),J.bobo.face("happy"),Ks(.8).then(()=>{ot.mode==="title"&&J.bobo.wave(1.8)}),J.pot.lid.visible=!0,J.pot.lid.position.set(0,.368,0),J.pot.spoon.visible=!1,oe.title(!0),oe.track(-1),oe.jar(),Qe.play("kitchen")}function hy(){ot.token++,Mp(),Kg(),nt.stop(),xs(),ot.stirOff&&ot.stirOff(),oe.sleepy(!1),ot.awake=null}function Yf(){hy(),qf()}function uy(){pe.unlock(),pe.fx.tap(),ot.mode==="title"&&(ot.token++,Mp(),oe.title(!1),ot.mode="play",ot.played=!0,fy(!1))}var fy=n=>Wn(iT(n)).catch(e=>{console.error(e),Yf()});async function iT(n){let e=ot.token;for(W.limit>0&&ji.slept&&(await gy(!0),I0(e)),n?(Nn("main",.6),await zt(.4)):(pe.fx.fanfare(),await sT());;)await rT(),I0(e)}async function sT(){let n=J.bobo;for(let e of[...J.live])Oc(e);if(Nn("main",1),J.pot.lidOff(),await Be("n.title"),W.orders===0)n.wave(1.6),await Be("b.hello"),Fx();else if(Nx()){zx(),oe.banner(Le("daily")),pe.fx.sparkle(),await Be("n.daily",{wait:!1});for(let e=0;e<3;e++)kp(1),Wn(Fn(oe.flyStar(X.w*(.3+e*.2),X.h*.18,e*.22)).then(()=>{oe.jar(!0),pe.fx.ding(e)}));await zt(2.4),oe.bannerOff()}else n.wave(1.2),await Be("n.welcome",{wait:!1}),await zt(1.2);await zt(.3)}async function rT(){let n=J.L,e=Cx(),t=ot.O={fid:e.friend,did:e.dish,dish:hf(e.dish),D:Rx(n.portrait),mistakes:0,wrong:0,left:[],tray:[],guests:[],lock:!1};nt.warm([`f.${t.fid}.hello`,`f.${t.fid}.wish.${t.did}`,"n.ask","n.here."+t.fid,"n.pick","n.pick2"]),await oT(t),await aT(t),await lT(t),await uT(t),await fT(t),await pT(t);let i=await mT(t);await gT(t),await bT(t,i)}async function oT(n){let e=J.L,t=J.bobo;oe.track(-1),Nn("main",.8),pi.add({id:"bobo",at:s=>t.headPos(s),r:.24,min:64,label:ay("bobo"),onTap:()=>{t.dance||(t.spin(),t.jump(.6),pe.fx.robot(),ct.burst("heart",t.topPos(Ot()),{n:4}),!nt.cur&&te()<.6&&Wn(Be("b.tap",{wait:!1})))}}),J.pot.setSoup(12576501,!0),J.pot.spoon.visible=!0,J.pot.restSpoon();let i=J.friends.get(n.fid);if(i&&J.live.has(i)&&i.root.visible){n.C=i,i.size!==e.friend.s&&await Fn(Gf(i,e.friend.x,e.friend.z,e.friend.s,.5)),t.face("happy"),await Be(nn(["b.ready.1","b.ready.2"]));return}pe.fx.doorbell(),t.face("wow"),await Be(nn(["n.doorbell.1","n.doorbell.2"]),{wait:!1}),await zt(1.1),i=n.C=Uc(n.fid,e.friend.x,e.friend.z,e.friend.s),pe.fx.boing(),await zt(.5),t.lookAt(i.headPos(Ot())),t.face("happy"),ct.burst("star",i.topPos(Ot()),{n:8}),await Be("n.here."+n.fid),i.wave(1.5),await Be(`f.${n.fid}.hello`),t.lookAt(null),W.orders>0&&te()<.3&&await Be(nn(["b.ready.1","b.ready.2"]))}async function aT(n){let e=J.L,t=J.bobo,i=n.C;Vc(0),Nn("ask",.9),t.moveTo(e.boboAsk[0],e.boboAsk[1],.7);let s=null;n.D.guess&&te()<.4?(s=nn(So),t.face("think"),await zt(.7),t.face("happy"),t.jump(.7),pe.fx.robot(),oe.bubble(2,Pi.food(s),Xf(t)),await Be("b.guess."+s),i.setMood("hmm"),await Be("n.ask2",{wait:!1})):await Be("n.ask",{wait:!1});let r=pi.add({id:"ask",at:o=>i.headPos(o),r:.4,tag:{icon:"ask"},label:Le("steps").ask});r.glow(!0),Si(6,()=>{oe.hand(o=>i.headPos(o)),Wn(Be("n.hint",{wait:!1}))}),await Fn(L0(r)),xs(),r.remove(),pe.fx.pop(),i.jump(.7),s&&(oe.bubble(2,Pi.food(s),Xf(t),!0),i.no(),t.face("oops"),pe.fx.no(),await Be(`f.${n.fid}.nosilly`),oe.bubbleOff(2)),i.setMood("happy"),oe.bubble(1,Pi.dish(n.did),Xf(i)),pe.fx.sparkle(),await Be(`f.${n.fid}.wish.${n.did}`),s&&(t.face("happy"),await Be("b.guessoops")),await D0(i.topPos(Ot()),"ask"),W.orders<2?await Be("n.know"):await zt(.2),i.setMood("idle"),oe.bubbleOff(1)}async function lT(n){let e=J.L,t=J.bobo,i=n.C,s=n.dish.needs.slice(),r=n.D;Vc(1),Nn("pick",.9),t.moveTo(e.boboX,e.boboZ,.6),t.face("idle"),oe.card.show(n.did,s);let o=yt(r.tray,s.length+1,e.tray.max),a=o>=4?1:0,l=Lr(px.filter(h=>!s.includes(h))).slice(0,o-s.length-a),c=Lr([...s,...l,...a?[nn(So)]:[]]);n.left=s.slice(),n.tray=c.map((h,u)=>{let f=$1(e,u,c.length),d=is(E0(h),f.x,0,f.z);kc(d,1,.35,u*.08),Ks(u*.08).then(()=>pe.fx.pop());let p={id:h,obj:d,slot:f,done:!1};return p.hit=pi.add({id:"food-"+h,obj:d,r:.2,dy:.11,label:Xr(Ur[h]),onTap:()=>Wn(cT(p))}),p.hit.enable(!1),p}),nt.warm(c.map(h=>"n.food."+h)),await zt(.4+c.length*.08),await Be(W.orders<2?"n.pick":"n.pick2",{wait:!1});for(let h of n.tray)h.hit.enable(!0);n.picking=!0,r.memory&&Ks(4.5).then(()=>{ot.O===n&&n.picking&&!n.lock&&(oe.card.flip(!0),pe.fx.whoosh(.08),ot.toldMemory||(ot.toldMemory=!0,Wn(Be("n.memory",{wait:!1}))))}),Si(8,nl),await Fn(new Promise(h=>{n.pickDone=h})),n.picking=!1,xs();for(let h of n.tray)h.done||(h.hit.remove(),ss(h.obj));pe.fx.yes(),i.cheer(1),t.face("happy"),ct.burst("star",J.pot.mouth(Ot()),{n:12}),await zt(.6),oe.card.hide()}function dy(){let n=ot.O;!n||!n.picking||!oe.card.flipped||(oe.card.flip(!1),pe.fx.tap(),Ks(2.6).then(()=>{ot.O===n&&n.picking&&!n.lock&&oe.card.flip(!0)}))}function nl(){let n=ot.O;if(!n||!n.picking||n.lock)return;let e=n.tray.find(t=>!t.done&&n.left.includes(t.id));e&&(e.hit.glow(!0),oe.hand(t=>rs(e.obj,.14,t)),Vf(e.obj),oe.card.flipped&&oe.card.flip(!1),oe.card.flash(e.id),Wn(Be(nn(["b.hint.1","b.hint.2"]),{wait:!1})))}async function py(n,e){let t=J.pot,i=t.mouth(Ot());i.y+=.12,pe.fx.whoosh(),await zn(n,i,{dur:.5,height:.42,spin:te(-2.5,2.5)}),await zn(n,t.surface(Ot()),{dur:.15,height:0,scale:n.scale.x*.55,ease:st.in2}),fr(n),pe.fx.plop(),t.plop(1),ct.burst("splash",t.mouth(Ot()),{n:10,color:t.color.getHex()}),t.addBits(tl(e),3),t.mix(tl(e),.4)}async function ry(n){let e=n.obj,t=Cn(e.position.x+te(-1.4,1.4),2.9,e.position.z-1.2);n.done=!0,n.hit.remove(),await zn(e,t,{dur:.7,height:.5,spin:10,scale:.4,ease:st.out2}),fr(e)}async function cT(n){let e=ot.O;if(!e||!e.picking||n.done||e.lock)return;let t=n.id,i=e.C,s=J.bobo;if(xs(),e.left.includes(t)){if(n.done=!0,n.hit.remove(),e.left.splice(e.left.indexOf(t),1),await Be("n.food."+t,{wait:!1}),await py(n.obj,t),oe.card.tick(t),i.nod(),!e.left.length)return e.pickDone();e.left.length===1&&e.D.check&&!e.checked&&te()<.7?(e.checked=!0,await hT(e)):Si(8,nl)}else if(So.includes(t)){n.done=!0,n.hit.remove(),await Be("n.food."+t,{wait:!1});let r=J.pot.mouth(Ot());r.y+=.12,await zn(n.obj,r,{dur:.5,height:.45,spin:3}),pe.fx.boing(),t==="duck"&&pe.fx.quack(),J.pot.plop(1.5),hi.bump(.4),i.setMood("happy"),i.jump(.8),s.face("wow"),await zn(n.obj,Cn(r.x+te(-1.3,1.3),2.9,r.z-1.2),{dur:.7,height:.5,spin:10,scale:.4,ease:st.out2}),fr(n.obj),await Be(nn(["n.silly.1","n.silly.2"]),{wait:!1}),await zt(.8),s.face("idle"),i.setMood("idle"),Si(8,nl)}else e.mistakes++,e.wrong++,pe.fx.no(),T0(n.obj),i.no(),oe.card.flipped&&oe.card.flip(!1),(e.wrong===1||te()<.5)&&await Be(nn(["n.wrong.1","n.wrong.2"]),{wait:!1}),e.wrong>=2?Si(1.2,nl):Si(6,nl)}async function hT(n){let e=J.L,t=J.bobo,i=n.C,s=n.left[0];n.lock=!0;for(let h of n.tray)h.done||h.hit.enable(!1);let r=n.tray.filter(h=>!h.done&&h.id!==s),o=r.length>0&&te()<.6,a=o?r.find(h=>So.includes(h.id))||nn(r):n.tray.find(h=>!h.done&&h.id===s);oe.card.flipped&&oe.card.flip(!1),n.offer=a.id,t.face("think"),await Fn(t.moveTo(a.slot.x-.3,a.slot.z-.12,.55)),t.armR=1,pe.fx.robot();let l=Cn(a.slot.x-.06,.8,a.slot.z-.12);await zn(a.obj,l,{dur:.35,height:.1}),t.face("happy");let c=!1;for(;;){await Be(nn(["b.check.1","b.check.2"]));let h=await Fn(oe.yesNo(c?!0:null));if(pe.fx.tap(),!o&&h){t.armR=0,pe.fx.yes(),ct.burst("star",l,{n:10}),await Be("b.checkright",{wait:!1}),a.done=!0,a.hit.remove(),n.left=[],await py(a.obj,a.id),oe.card.tick(a.id);break}if(!o){oe.card.flash(s),t.face("think"),await Be("b.checklook"),t.face("happy"),c=!0;continue}if(!h){t.face("oops"),t.armR=0,pe.fx.yes(),ct.burst("star",l,{n:14}),i.setMood("happy"),i.jump(.6),await Be(nn(["b.checkoops.1","b.checkoops.2"])),So.includes(a.id)?await ry(a):await zn(a.obj,Cn(a.slot.x,0,a.slot.z),{dur:.35,height:.15});break}t.armR=0,n.mistakes++;let u=J.pot.mouth(Ot());u.y+=.12,await zn(a.obj,u,{dur:.5,height:.4,spin:3}),pe.fx.blech(),J.pot.plop(1.7),hi.bump(.5),t.face("oops"),i.setMood("hmm"),So.includes(a.id)?await ry(a):await zn(a.obj,Cn(a.slot.x,0,a.slot.z),{dur:.5,height:.6,spin:-3}),a.obj.rotation.z=0,await Be("b.blech");break}t.face("idle"),i.setMood("idle"),await Fn(t.moveTo(e.boboX,e.boboZ,.5)),n.lock=!1;for(let h of n.tray)h.done||h.hit.enable(!0);n.left.length?Si(5,nl):n.pickDone()}async function uT(n){let e=J.L,t=J.bobo,i=J.pot,s=J.K,r=n.C,o=Up[n.dish.tune]||Up.twinkle;Vc(2),Nn("stir",1),await Fn(t.moveTo(e.boboStir[0],e.boboStir[1],.6)),t.lookAt(Cn(e.potX,.3,e.potZ+.75)),t.face("happy"),dt(.9,M=>{t.heat=M,s.heat=M,i.heat=M}),pe.sizzle(!0),pe.fx.whir(),await Be("b.heat"),await Be("n.stir",{wait:!1}),Qe.setBase(.22),oe.notes(o);let a=KE("stirpad"),l=o.length,c=0,h=0,u=null,f,d=new Promise(M=>{f=M}),p=M=>{let b=Mo(i.surface(Ot()),{});return Math.atan2(M.clientY-b.y,M.clientX-b.x)},x=()=>{for(;c<l&&o[c]<0;)c++;if(!(c>=l)){for(pe.note(o[c]),oe.noteOn(c),c++,c===Math.ceil(l/2)&&W.orders>0&&Wn(Be("b.hot",{wait:!1})),i.push(2.4),i.plop(.3),ct.burst("note",i.mouth(Ot()),{n:1}),te()<.6&&pe.fx.bubble(),i.mix(n.dish.soup,.16),r.jump(.22);c<l&&o[c]<0;)c++;c>=l&&f()}},m=()=>{oe.hand(M=>i.surface(M),!0),Wn(Be("n.stirmore",{wait:!1}))},g=M=>{if(!(M.button>0)){u=p(M),i.stirTo(u),x(),xs(),Si(6,m);try{a.setPointerCapture(M.pointerId)}catch{}}},_=M=>{if(u==null)return;let b=p(M),w=b-u;w>Math.PI&&(w-=We),w<-Math.PI&&(w+=We),u=b,h+=Math.abs(w),i.stirTo(b),i.push(w*1.6),h>1.5&&(h=0,x())},v=()=>{u=null},y=M=>{(M.key===" "||M.key==="Enter")&&(M.preventDefault(),x())};a.hidden=!1,a.addEventListener("pointerdown",g),a.addEventListener("pointermove",_),a.addEventListener("pointerup",v),a.addEventListener("pointercancel",v),window.addEventListener("keydown",y),ot.stirTick=x;let S=()=>{a.hidden=!0,a.removeEventListener("pointerdown",g),a.removeEventListener("pointermove",_),a.removeEventListener("pointerup",v),a.removeEventListener("pointercancel",v),window.removeEventListener("keydown",y),ot.stirTick=null};ot.stirOff=S,Si(4,m);try{await Fn(d)}finally{S(),ot.stirOff=null}xs(),oe.notesOff(),i.restSpoon(),Qe.setBase(1),i.setSoup(n.dish.soup),pe.fx.yes(),pe.fx.sparkle(),ct.burst("star",i.mouth(Ot()),{n:16}),dt(.9,M=>{t.heat=1-M,s.heat=1-M*.8,i.heat=1-M*.72}),pe.sizzle(!1),t.face("happy"),t.cheer(1),r.cheer(1),t.lookAt(null),await Be("n.stirdone")}async function oy(n){let e=n.C,t=J.pot,i=t.surface(Ot()),s=is(C0(t.color.getHex()),i.x,i.y+.05,i.z,.01);s.rotation.y=-Math.PI/2,kc(s,1.1,.2),e.lookAt(t.mouth(Ot()));let r=e.mouthPos(Ot());r.z+=.14,r.y-=.02,await zn(s,r,{dur:.65,height:.22}),e.eat(),pe.fx.slurp(),await zt(.3),ss(s,.2),await zt(1),e.lookAt(null)}async function fT(n){let e=J.L,t=J.bobo,i=n.C;Vc(3),Nn("taste",.9),t.moveTo(e.boboX,e.boboZ,.6),W.orders<2?await Be("n.taste"):await zt(.3),await oy(n);let s=n.want=nn(n.dish.fix);nt.warm(["b.topping."+s,`f.${n.fid}.yum`,"n.food."+s]),i.setMood("hmm"),pe.fx.hmm(),await Be(`f.${n.fid}.hmm`),oe.bubble(1,Pi.food(s),Xf(i)),t.face("think"),await Be("b.topping."+s,{wait:!1});let r=Lr([s,...Lr(mx.filter(o=>o!==s)).slice(0,n.D.tier>=1?2:1)]);n.fix=r.map((o,a)=>{let l=e.fix.x0+(a-(r.length-1)/2)*e.fix.dx,c=is(E0(o),l,0,e.fix.z);kc(c,1.2,.35,a*.09),Ks(a*.09).then(()=>pe.fx.pop());let h={id:o,obj:c,x:l};return h.hit=pi.add({id:"fix-"+o,obj:c,r:.22,dy:.13,label:Xr(Ur[o]),onTap:()=>Wn(dT(h))}),h}),n.fixing=!0,n.fixWrong=0,Si(8,my),await Fn(new Promise(o=>{n.fixDone=o})),oe.bubbleOff(1),t.face("happy"),await oy(n),i.setMood("happy"),i.cheer(1.2),ct.burst("heart",i.topPos(Ot()),{n:12}),pe.fx.yes(),await Be(`f.${n.fid}.yum`),await D0(i.topPos(Ot()),"taste"),W.orders<2?await Be("n.fixed"):await zt(.2)}function my(){let n=ot.O;if(!n||!n.fixing)return;let e=n.fix.find(t=>t.id===n.want);e&&(e.hit.glow(!0),oe.hand(t=>rs(e.obj,.16,t)),Vf(e.obj),Wn(Be("n.fixpick",{wait:!1})))}async function dT(n){let e=ot.O;if(!e||!e.fixing)return;if(xs(),n.id!==e.want){e.mistakes++,e.fixWrong++,pe.fx.no(),T0(n.obj),e.C.no(),await Be("n.fixwrong",{wait:!1}),Si(e.fixWrong>=2?1:4,my);return}e.fixing=!1;for(let i of e.fix)i.hit.remove();await Be("n.food."+n.id,{wait:!1});let t=J.pot.mouth(Ot());t.y+=.4,await zn(n.obj,t,{dur:.5,height:.3}),dt(.7,(i,s)=>{n.obj.rotation.z=Math.sin(s*Math.PI)*2},st.lin),iy(tl(n.id)),pe.fx.sparkle(),J.pot.mix(tl(n.id),.1),J.pot.addBits(tl(n.id),2,"leaf"),await zt(.75);for(let i of e.fix)ss(i.obj);e.fixDone()}async function pT(n){let e=J.L,t=J.bobo,i=n.C,s=J.pot;Nn("main",.8),t.moveTo(e.boboX,e.boboZ,.5),s.restSpoon(),s.lidOn(),await zt(.45),pe.fx.lid(),pe.fx.roll(1.1),s.rattle(1.15),t.face("wow"),i.setMood("wow"),await zt(1.2);let r=Cn(e.potX,0,e.potZ);ct.burst("poof",Cn(r.x,.25,r.z),{n:18}),ct.burst("star",Cn(r.x,.4,r.z),{n:20}),pe.fx.poof(),pe.fx.fanfare(),hi.bump(.5),s.group.visible=!1,J.K.heat=0,s.heat=0,n.master=is(Bc(n.did),r.x,0,r.z,.01),kc(n.master,1.3,.5),dt(1.3,o=>{n.master.rotation.y=(1-o)*We},st.out3),t.cheer(1.2),i.cheer(1.2),ct.confetti(Cn(r.x,1.4,r.z),40,.9,2.2),await Be("n.tada"),await Be("n.dish."+n.did),t.face("happy"),i.setMood("happy")}async function mT(n){let e=J.L,t=J.bobo,i=n.C;Vc(4);let s=Lr(sr().filter(y=>y!==n.fid)).slice(0,Math.min(n.D.guests,e.row.max-1)),r=q1(e,s.length+1),o=Math.ceil(s.length/2),a=r.filter((y,S)=>S!==o),l=n.frame=Y1(e,r);Nn("share",1,l),Gf(i,...r[o],.7),i.slot=r[o],pe.fx.doorbell(),n.guests=s.map((y,S)=>{let M=a[S],b=Uc(y,M[0],M[1],M[2],.2+S*.2);return b.slot=M,b.setMood("hmm"),Ks(.2+S*.2).then(()=>pe.fx.boing()),b});let c=[i,...n.guests].sort((y,S)=>y.slot[0]-S.slot[0]);for(let y of c)y.fed=!1;nt.warm(c.map((y,S)=>"n.count."+(S+1))),await Be("n.share"),t.moveTo(l.bobo[0],l.bobo[1],.6).then(()=>{ot.O===n&&t.lookAt(Cn(n.master.position.x,.3,n.master.position.z+.9))}),t.face("happy"),t.jump(.8),pe.fx.robot(),await Be("b.copy"),await Be("n.serve",{wait:!1});let h=0,u,f=new Promise(y=>{u=y}),d=c.map(y=>{let S=pi.add({id:"serve-"+y.id,at:M=>y.headPos(M),r:.34*(y.size||1)+.06,tag:{icon:"heart",cls:"gold"},label:Xr(To(y.id)),onTap:()=>Wn(p(y,S))});return S.glow(!0),S}),p=async(y,S)=>{if(y.fed)return;y.fed=!0,S.remove(),xs();let M=++h;t.pointing=1,t.face("wow"),pe.fx.whir();let b=is(Bc(n.did),n.master.position.x,.05,n.master.position.z,.3);ct.burst("spark",rs(n.master,.2),{n:10});let w=Cn(y.slot[0],0,y.slot[1]+e.plateDz);pe.fx.count(M-1),oe.count(M,E=>E.copy(w).setY(.35)),await Be("n.count."+M,{wait:!1}),await zn(b,w,{dur:.55,height:.55,scale:.9*y.slot[2]}),pe.fx.plop(),y.setMood("happy"),y.eat(),ct.burst("heart",y.topPos(Ot()),{n:6}),pe.fx.nom(),t.pointing=0,t.face("happy"),h>=c.length?u():(M===2&&!nt.cur&&Wn(Be("b.copy2",{wait:!1})),Si(6,x))},x=()=>{let y=c.find(S=>!S.fed);y&&oe.hand(S=>y.headPos(S))};Si(7,x),await Fn(f),xs();for(let y of d)y.remove();await zt(.9),oe.countOff(),pe.fx.yes();for(let y of c)y.cheer(1);await Be("n.all");let m=Dx(n.fid,n.did,n.mistakes);t.face("love"),t.cheer(1.4),pe.fx.whir(),Nn("town",1.3);let g=Math.max(0,W.town-1),_=Ot(),v=()=>J.city.target(g,_);v();for(let y=0;y<5;y++){let S=is(Bc(n.did),n.master.position.x,.2,n.master.position.z,.25),M=Cn(te(-2,2),te(-.5,1.5),0),b=Ot();dt(.2+y*.13,null).then(()=>(pe.fx.whoosh(.07),dt(1,w=>{b.copy(v()).add(M),S.position.lerpVectors(n.master.position,b,w),S.position.y+=Math.sin(w*Math.PI)*1.6,S.scale.setScalar(.25+w*.5),S.rotation.y=w*9},st.io2))).then(()=>fr(S))}return await zt(1.5),v(),m.lit?(J.city.lightNext(),pe.fx.star(3),pe.fx.sparkle(),ct.burst("star",_,{n:26,scale:5})):(J.city.fireworks(2.5),pe.fx.firework()),await Be("n.town"),await D0(_,"share"),m}async function gT(n){let e=J.bobo,t=[n.C,...n.guests];Nn("party",.9,n.frame?{lx:n.frame.lx,hw:n.frame.hw*1.06}:null),Qe.play("party",.4),J.K.party=1,e.lookAt(null);for(let s of t)s.dance=1,s.setMood("happy");e.dance=1,e.face("happy"),pe.fx.cheer(),ct.confetti(Cn(0,2.3,-.2),70,1.6,1.2),W.orders<=3?await Be("n.party",{wait:!1}):await nT();let i=t.map(s=>pi.add({id:"dance-"+s.id,at:r=>s.headPos(r),r:.3,onTap:()=>{s.jump(1.1),pe.fx.boing(),ct.burst("heart",s.topPos(Ot()),{n:5})}}));i.push(pi.add({id:"dance-bobo",at:s=>e.headPos(s),r:.28,onTap:()=>{e.spin(),pe.fx.robot(),ct.burst("note",e.topPos(Ot()),{n:5})}}));for(let s=0;s<16;s++){for(let o of t)o.onBeat(s);e.onBeat(s),s%4===2&&ct.confetti(Cn(te(-1.2,1.2),2.2,te(-.5,.2)),18,1.2,1),s===3&&(n.C.wave(1.4),await Be(`f.${n.fid}.thanks`,{wait:!1})),s===9&&await Be(te()<.4?"b.team":nn(["b.yay.1","b.yay.2","b.yay.3"]),{wait:!1});let r=_i.speed===1?Qe.toBeat():null;await zt(r==null?.5:r<.2?r+Qe.cur.beat:r)}for(let s of i)s.remove();for(let s of t)s.dance=0;e.dance=0,J.K.party=0,Qe.play("kitchen",.8)}async function xT(n,e){let t=J.L,i=J.bobo,s=Cn(t.gift.x,.62,t.gift.z),r,o,a,l=1.5,c;if(n.kind==="hat")r=vc(n.id),o=Le("newHat"),a="n.gift.hat",l=1.7,c=async()=>{await zn(r,i.topPos(Ot()),{dur:.5,height:.3,scale:1}),fr(r),ko(),i.jump(1),i.spin(),pe.fx.yes(),ct.burst("star",i.topPos(Ot()),{n:10}),await Be("b.hat")};else if(n.kind==="pot"){let f=Ha((Or.find(d=>d.id===n.id)||Or[0]).c);f.empty(),f.spoon.visible=!1,r=f.group,o=Le("newPot"),a="n.gift.pot",l=.8,c=async()=>{await Fn(ss(r)),ko()}}else n.kind==="toy"?(r=qa(n.id),o=Le("newToy"),a="n.gift.toy",c=async()=>{let f=Math.max(0,W.toys.indexOf(n.id)),d=S0(f);Nn("main",.9),await zn(r,d,{dur:1,height:.9,scale:1}),r.userData.update=u,ty(n.id,r),pe.fx.ding(4),ct.burst("star",d.clone().setY(d.y+.2),{n:10,scale:2}),await zt(.5)}):(r=Wf(.17),o=Le("bonus"),a="n.gift.bonus",l=1.3,c=async()=>{await Fn(ss(r))});let h=!0,u=r.userData.update;r.userData.update=(f,d)=>{u&&u(f,d),h&&(r.rotation.y+=f*1.9)},is(r,e.x,e.y,e.z,.01),oe.banner(o),await zn(r,s,{dur:.6,height:.25,scale:l}),await Be(a),await zt(.6),oe.bannerOff(),h=!1,r.rotation.y=0,await c()}async function yT(){let n=J.L,e=J.bobo;Nn("gift",.9),e.moveTo(n.boboGift[0],n.boboGift[1],.6),e.face("wow");let i=A0(...nn([[16735631,16765503],[5082623,16777215],[2933928,16748469],[9067760,16765503],[16747050,5082623]])),s=is(i.group,n.gift.x,2.4,n.gift.z);s.userData.update=i.update,await zn(s,Cn(n.gift.x,0,n.gift.z),{dur:.6,height:0,ease:st.outBounce}),pe.fx.boing(),hi.bump(.3),await Be("n.gift",{wait:!1});let r=pi.add({id:"gift",obj:s,r:.3,dy:.17,label:Le("newToy")});r.glow(!0),Si(5,()=>{oe.hand(o=>rs(s,.2,o)),Wn(Be("n.hint",{wait:!1}))});for(let o=0;o<3;o++)await Fn(L0(r)),xs(),i.shake=.6+o*.35,pe.fx.rattle(),Vf(s,.05+o*.03),ct.burst("spark",rs(s,.3),{n:6+o*3});r.remove(),pe.fx.pop(),pe.fx.fanfare(),i.inner.visible=!0,dt(.7,o=>{i.lid.position.set(o*.9,.24+Math.sin(o*Math.PI)*.9+o*.6,-o*.5),i.lid.rotation.z=-o*2.6},st.out2).then(()=>{i.lid.visible=!1}),ct.burst("star",rs(s,.35),{n:26}),ct.confetti(rs(s,.7),50,.6,2.6),await xT(Lx(),rs(s,.3)),ss(s)}async function vT(){let n=J.L,e=J.bobo;Nn("gift",.8),pe.fx.big(),oe.jar(!0),await Be("n.jar");let t=R0(),i=is(t.group,n.gift.x,2.5,n.gift.z);i.userData.update=t.update,await zn(i,Cn(n.gift.x,0,n.gift.z),{dur:.6,height:0,ease:st.outBounce}),pe.fx.boing(),hi.bump(.5),e.face("wow"),await Be("n.chest",{wait:!1});let s=pi.add({id:"chest",obj:i,r:.34,dy:.2,label:Le("locked")});s.glow(!0),Si(5,()=>{oe.hand(o=>rs(i,.25,o)),Wn(Be("n.hint",{wait:!1}))}),await Fn(L0(s)),xs(),s.remove(),t.shake=1,pe.fx.rattle(),await zt(.55),pe.fx.creak(),await Da(.6,o=>t.setOpen(o),st.outBack),pe.fx.big(),ct.burst("star",rs(i,.4),{n:30}),ct.confetti(rs(i,.9),80,.8,3);let r=Ix();if(oe.jar(),r.kind==="friend"){oe.banner(Le("newFriend")),await Be("n.newfriend");for(let a of[...J.live])Oc(a);ss(i),await zt(.5),Nn("main",.8);let o=Uc(r.id,n.friend.x,n.friend.z,n.friend.s);pe.fx.boing(),ct.confetti(Cn(n.friend.x,2,n.friend.z),60,1,1.5),await zt(.5),await Be("n.here."+r.id),o.wave(1.5),o.setMood("happy"),await Be(`f.${r.id}.hello`),oe.bannerOff()}else if(r.kind==="dish"){let o=is(Bc(r.id),i.position.x,.3,i.position.z,.01);o.userData.update=a=>{o.rotation.y+=a*1.6},oe.banner(Le("newDish")),await zn(o,Cn(n.gift.x,.66,n.gift.z+.1),{dur:.6,height:.2,scale:1.5}),await Be("n.newdish"),await Be("n.dish."+r.id),await zt(.5),oe.bannerOff(),ss(o),ss(i)}else{oe.banner(Le("bonus"));for(let o=0;o<3;o++){let a=is(Wf(.14),i.position.x,.35,i.position.z,.01);dt(1.4,l=>{a.position.set(i.position.x+(o-1)*.34*l,.35+Math.sin(l*Math.PI)*.5+l*.3,i.position.z),a.scale.setScalar(Math.max(.01,Math.sin(l*Math.PI)*1.4)),a.rotation.y=l*8},st.out2).then(()=>fr(a))}await Be("n.gift.bonus"),await zt(.6),oe.bannerOff(),ss(i)}}async function _T(){Nn("town",1.4),Qe.play("party",.5),J.city.fireworks(8),oe.banner(Le("gradTitle")),Wn((async()=>{for(let n=0;n<7;n++)pe.fx.firework(),await zt(1)})()),await Be("n.townfull"),await Be("n.grad"),await zt(2.5),oe.bannerOff(),Qe.play("kitchen",1)}async function gy(n=!1){if(ji.slept=!0,ot.mode="sleepy",n)Hc(1);else{Qe.silence(1.6),pe.fx.lullaby(),Nn("main",1.5),dt(2.6,e=>Hc(e),st.io2),J.bobo.face("sleep");for(let e of J.live)e.setMood("idle"),e.wave(2);await Be("n.sleepy"),await Be("b.bye",{wait:!1})}oe.sleepy(!0),oe.hud(!1),await Fn(new Promise(e=>{ot.awake=e})),ot.awake=null,ot.mode="play",oe.sleepy(!1),oe.hud(!0),Ox(),dt(1.2,e=>Hc(1-e),st.io2),Qe.play("kitchen"),J.bobo.face("happy"),pe.fx.sparkle()}function xy(){ot.awake&&ot.awake()}async function bT(n,e){let t=J.L;oe.track(5);for(let r of[...J.things])ss(r);if(n.guests.length){for(let r of n.guests)r.wave(.7);await zt(.6);for(let r of n.guests)Oc(r);pe.fx.pop(),Gf(n.C,t.friend.x,t.friend.z,t.friend.s,.7)}await zt(.3),await yT(),Px()&&await vT(),e.townDone&&await _T(),oe.jar(),Ux()&&await gy(),Nn("main",.9),J.bobo.moveTo(t.boboX,t.boboZ,.6),J.bobo.face("happy"),await Be("n.next",{wait:!1}),await Fn(oe.next(Le("next"))),pe.fx.tap();let i=W.queue.length?J.friends.get(W.queue[0][0]):null,s=i&&J.live.has(i)&&i.root.visible?i:null;for(let r of[...J.live])r!==s&&Oc(r);await zt(.5),ly(),s&&(s.setMood("idle"),s.dance=0)}function yy(){let n=Ot();ju(e=>{let t=J.pot;t.group.visible&&t.heat>.08&&!t.lid.visible&&ct.steam(t.mouth(n),t.heat,e,.22)}),J.onLayout=()=>{if(ot.mode==="title")return qf();(ot.mode==="play"||ot.mode==="sleepy")&&(hy(),cy(),ot.mode="play",fy(!0))},X.renderer.domElement.addEventListener("pointerdown",()=>{pe.unlock()})}function vy(n){_i.speed=n?0:window.__SK_SPEED||1}function _y(){window.__SK_TIER===void 0&&(W.quality==="low"?(X.auto=!1,cc(0)):W.quality==="high"?(X.auto=!1,cc(2)):(X.auto=!0,X.baseTier!=null&&cc(X.baseTier)))}async function MT(n){n!=="en"&&n!=="zh"||(W.lang=n,Ci(),oe.lang(),await nt.load(n,"assets/voice/"))}async function wT(){wx(window.__SK_SAVE),oe.init({play:uy,home:Yf,peek:dy,awake:xy,lang:MT,pause:vy,wear:n=>{ko(),n==="hat"&&nt.say("n.wear")},quality:_y,resetAll:()=>{ko(),Fc(),J.city.setLit(0,!0),oe.jar(),oe.lang(),Yf()}}),oe.loader.progress(.04,Le("loading"));try{ax(document.getElementById("c"))}catch{oe.loader.fail(Le("noGl"),Le("noGl2"));return}X.baseTier=X.tier,X.onGone=n=>{n?(pe.pause(!0),oe.loader.fail(Le("gone"),Le("gone2"))):(oe.loader.clear(),pe.pause(document.hidden))},_y(),await fx("assets/tex/",n=>oe.loader.progress(.04+n*.3)),j1(),yy(),Qe.setFiles("assets/music/",{kitchen:{file:"kitchen.mp3",start:.15,len:59.994,beat:.62494},party:{file:"party.mp3",start:.15,len:37.65,beat:.58828}}),pe.setMusic(W.music),pe.setVoice(W.voice),oe.loader.progress(.4),await Promise.race([nt.load(W.lang,"assets/voice/",n=>oe.loader.progress(.4+n*.55)),new Promise(n=>setTimeout(n,2e4))]),qf(),window.__SK_SPEED&&(_i.speed=window.__SK_SPEED),cx(),window.__game={G:ot,S:W,SESSION:ji,ST:J,ENG:X,TIME:_i,UI:oe,IMG:Pi,HIT:pi,VO:nt,SND:pe,MUSIC:Qe,rig:hi,PROPS:P0,thumb:tr},oe.loader.progress(1),await new Promise(n=>setTimeout(n,350)),oe.loader.done(),window.__ready=!0}document.addEventListener("contextmenu",n=>n.preventDefault());document.addEventListener("gesturestart",n=>n.preventDefault());document.addEventListener("touchmove",n=>{(!n.target.closest||!n.target.closest("#bookBody, #grownBody"))&&n.preventDefault()},{passive:!1});document.addEventListener("visibilitychange",()=>pe.pause(document.hidden));window.addEventListener("pagehide",()=>{try{Ci()}catch{}});wT().catch(n=>{console.error(n);try{oe.loader.fail(String(n&&n.message||n),"")}catch{}});})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
