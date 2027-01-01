# Vite Plugin Kinyo

**English** · [简体中文](README_CN.md)　 [![Canvas CI](https://github.com/yamiyang/vite-plugin-kinyo/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/vite-plugin-kinyo/actions/workflows/canvas.yml)

**Vite Plugin Kinyo** lets a React app keep its page shell and render a selected JSX subtree on Canvas. Add `motmot()` before `react()` in Vite and put `/* @motmot */` at the top of a JSX or TSX module.

- Inside `<Canvas>`, turn `div`, `span`, `p`, `button` and controlled text or password inputs into [Kinyo React](https://github.com/yamiyang/kinyo-react) components. A marked module without a Canvas boundary converts all native JSX tags. Use that mode for dedicated child components.
- Use explicit attributes, inline style objects and numbers for pixels. Unsupported tags, refs, class names and style keys produce a source-located diagnostic. Clicks have no DOM event. Input changes expose only `target.value` and `currentTarget.value`. The host page supplies accessibility semantics.
- Import `createWorker` from `virtual:motmot-worker` for a separately bundled worker. Add `/// <reference types="vite-plugin-motmot/client" />` to your Vite environment declarations for TypeScript.

[React guide](https://yamiyang.github.io/kinyo/?lang=en#/docs/react) · [Example](https://github.com/yamiyang/kinyo/tree/master/examples/react) · [Kinyo ecosystem](https://github.com/yamiyang/kinyo)
