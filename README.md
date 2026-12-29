# Vite Plugin Muser

**English** · [简体中文](README_CN.md)　 [![Canvas CI](https://github.com/yamiyang/vite-plugin-muser/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/vite-plugin-muser/actions/workflows/canvas.yml)

**Vite Plugin Muser** lets a React app keep its page shell and render a selected JSX subtree on Canvas. Add `muser()` before `react()` in Vite and put `/* @muser */` at the top of a JSX or TSX module.

- Inside `<Canvas>`, turn `div`, `span`, `p`, `button` and controlled text or password inputs into [Muser React](https://github.com/yamiyang/muser-react) components. A marked module without a Canvas boundary converts all native JSX tags. Use that mode for dedicated child components.
- Use explicit attributes, inline style objects and numbers for pixels. Unsupported tags, refs, class names and style keys produce a source-located diagnostic. Clicks have no DOM event. Input changes expose only `target.value` and `currentTarget.value`. The host page supplies accessibility semantics.
- Import `createWorker` from `virtual:muser-worker` for a separately bundled worker. Add `/// <reference types="vite-plugin-muser/client" />` to your Vite environment declarations for TypeScript.

[React guide](https://yamiyang.github.io/muser/?lang=en#/docs/react) · [Example](https://github.com/yamiyang/muser/tree/master/examples/react) · [Muser ecosystem](https://github.com/yamiyang/muser)
