# Vite Plugin Kinyo

[English](README.md) · **简体中文**　 [![Canvas CI](https://github.com/yamiyang/vite-plugin-kinyo/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/vite-plugin-kinyo/actions/workflows/canvas.yml)

**Vite Plugin Kinyo** 让已有 React 页面保留外层 DOM，把指定的 JSX 子树交给 Canvas 绘制。将 `motmot()` 放在 Vite 的 `react()` 插件之前，再在 JSX 或 TSX 文件顶部加上 `/* @motmot */`。

- 插件把 `<Canvas>` 内的 `div`、`span`、`p`、`button` 和受控文本或密码输入框编译为 [Kinyo React](https://github.com/yamiyang/kinyo-react) 组件。标记过的文件如果没有 Canvas 边界，转换范围是整个文件，适合独立的画布子组件。
- 请显式列出属性，使用内联样式对象和数字像素值。遇到不支持的标签、ref、className 或样式名会提示源码位置。点击回调没有 DOM 事件，输入变化只提供 `target.value` 与 `currentTarget.value`。无障碍语义由宿主页提供。
- 从 `virtual:motmot-worker` 导入 `createWorker` 即可单独打包绘制线程。使用 TypeScript 时，在 Vite 环境声明中添加 `/// <reference types="vite-plugin-motmot/client" />`。

## Three.js 组件

启用 `motmot()` 后，插件还会自动识别应用 JS、TS、JSX、TSX 里的 `component('three', …)` 组件，编译符合条件的变换。此功能无需 React 或 JSX 标记。在应用中安装 `motmot-three`（从 `0.1.0-dev.6` 起）、一份共享的 Kinyo 运行时（`@kinyo/ui` 或工作区别名 `motmot`，从 `2.0.0-dev.13` 起）以及 TypeScript 5.9.3 或更高版本。编译器在 Vite 开发和构建时运行。

依赖缺失或版本不兼容时，组件沿用原来的渲染流程。混合使用 JSX 时，插件先处理 `/* @motmot */`。生成三维变换代码的模块在这一步暂不提供源码映射。

[React 指南](https://yamiyang.github.io/kinyo/?lang=zh#/docs/react) · [示例](https://github.com/yamiyang/kinyo/tree/master/examples/react) · [Kinyo 生态](https://github.com/yamiyang/kinyo/blob/master/README_CN.md)
