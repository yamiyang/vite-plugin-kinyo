# Vite Plugin Kinyo

**English** · [简体中文](README_CN.md)　 [![Canvas CI](https://github.com/yamiyang/vite-plugin-kinyo/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/vite-plugin-kinyo/actions/workflows/canvas.yml)

**Vite Plugin Kinyo** lets a React app keep its page shell and render a selected JSX subtree on Canvas. Add `motmot()` before `react()` in Vite and put `/* @motmot */` at the top of a JSX or TSX module.

- Inside `<Canvas>`, turn `div`, `span`, `p`, `button` and controlled text or password inputs into [Kinyo React](https://github.com/yamiyang/kinyo-react) components. A marked module without a Canvas boundary converts all native JSX tags. Use that mode for dedicated child components.
- Use explicit attributes, inline style objects and numbers for pixels. Unsupported tags, refs, class names and style keys produce a source-located diagnostic. Clicks have no DOM event. Input changes expose only `target.value` and `currentTarget.value`. The host page supplies accessibility semantics.
- Import `createWorker` from `virtual:motmot-worker` for a separately bundled worker. Add `/// <reference types="vite-plugin-motmot/client" />` to your Vite environment declarations for TypeScript.

## Three.js components

With `motmot()` enabled, the plugin also detects eligible `component('three', …)` transforms in application JS, TS, JSX and TSX. These transforms do not require React or a JSX pragma. Install `motmot-three` from `0.1.0-dev.6`, one shared Kinyo runtime (`@kinyo/ui` or workspace alias `motmot`) from `2.0.0-dev.13`, and TypeScript 5.9.3 or newer in the application. The compiler runs at build time and during Vite development.

Missing or incompatible peers leave the module on its original render path. In mixed JSX modules, the normal `/* @motmot */` conversion runs first. A module that receives a compiled transform currently has no source map for this step.

[React guide](https://yamiyang.github.io/kinyo/?lang=en#/docs/react) · [Example](https://github.com/yamiyang/kinyo/tree/master/examples/react) · [Kinyo ecosystem](https://github.com/yamiyang/kinyo)
