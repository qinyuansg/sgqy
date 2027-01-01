// One place to import the small UI library from. No build step.
import { h, render, Fragment, createContext } from './preact.module.js';
import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext, useReducer } from './hooks.module.js';
import htm from './htm.module.js';

export const html = htm.bind(h);
export { h, render, Fragment, createContext, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext, useReducer };
