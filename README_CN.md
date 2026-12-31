# Vite Plugin Motmot

[English](README.md) · **简体中文**　 [![Canvas CI](https://github.com/yamiyang/vite-plugin-motmot/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/vite-plugin-motmot/actions/workflows/canvas.yml)

**Vite Plugin Motmot** 让已有 React 页面保留外层 DOM，把指定的 JSX 子树交给 Canvas 绘制。将 `motmot()` 放在 Vite 的 `react()` 插件之前，再在 JSX 或 TSX 文件顶部加上 `/* @motmot */`。

- 插件把 `<Canvas>` 内的 `div`、`span`、`p`、`button` 和受控文本或密码输入框编译为 [Motmot React](https://github.com/yamiyang/motmot-react) 组件。标记过的文件如果没有 Canvas 边界，转换范围是整个文件，适合独立的画布子组件。
- 请显式列出属性，使用内联样式对象和数字像素值。遇到不支持的标签、ref、className 或样式名会提示源码位置。点击回调没有 DOM 事件，输入变化只提供 `target.value` 与 `currentTarget.value`。无障碍语义由宿主页提供。
- 从 `virtual:motmot-worker` 导入 `createWorker` 即可单独打包绘制线程。使用 TypeScript 时，在 Vite 环境声明中添加 `/// <reference types="vite-plugin-motmot/client" />`。

[React 指南](https://yamiyang.github.io/motmot/?lang=zh#/docs/react) · [示例](https://github.com/yamiyang/motmot/tree/master/examples/react) · [Motmot 生态](https://github.com/yamiyang/motmot/blob/master/README_CN.md)
