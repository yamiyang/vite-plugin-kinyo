import { parse } from '@babel/parser';
import { traverseFast } from '@babel/types';
import MagicString from 'magic-string';

const components = new Map([
  ['div', 'View'],
  ['span', 'Text'],
  ['p', 'Text'],
  ['button', 'Button'],
  ['input', 'Input'],
]);

const layout = [
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'padding',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'position',
  'left',
  'top',
  'right',
  'bottom',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'backgroundColor',
];
const typography = ['fontSize', 'fontWeight', 'fontFamily', 'color'];
const border = ['borderWidth', 'borderColor', 'borderRadius'];
const styles = {
  View: new Set([...layout, ...border, 'display', 'gap', 'flexDirection', 'alignItems', 'justifyContent']),
  Text: new Set([...layout, ...typography, ...border, 'lineHeight', 'textAlign']),
  Button: new Set([...layout, ...typography]),
  Input: new Set([...layout, ...typography]),
};

const attributes = {
  View: ['onClick'],
  Text: ['onClick'],
  Button: ['type', 'disabled', 'onClick'],
  Input: ['type', 'value', 'placeholder', 'maxLength', 'disabled', 'readOnly', 'onChange'],
};

// TypeScript assertions don't change the value supplied to the renderer.
function unwrap(node) {
  while (node?.type === 'TSAsExpression' || node?.type === 'TSSatisfiesExpression') node = node.expression;
  return node;
}
function literal(node) {
  const value = unwrap(node?.type === 'JSXExpressionContainer' ? node.expression : node);
  return value?.type === 'StringLiteral' ? value.value : undefined;
}

function checkStyle(kind, attr, edit, fail) {
  const obj = unwrap(attr.value?.expression);
  if (obj?.type !== 'ObjectExpression') fail(attr, 'Use an inline style object for DOM conversion');
  const names = new Set();
  let display;
  for (const prop of obj.properties) {
    if (prop.type !== 'ObjectProperty' || prop.computed) fail(prop, 'Use explicit style keys');
    const key = prop.key.name ?? prop.key.value;
    if (!styles[kind].has(key)) fail(prop, 'Unsupported ' + kind + ' style "' + key + '"');
    names.add(key);
    const value = literal(prop.value);
    if (key === 'display') {
      if (value !== 'flex') fail(prop, 'Only display: "flex" is supported');
      display = prop;
    }
    if (value !== undefined && /^(?:-?\d*\.?\d+)(?:px|em|rem|vh|vw)$/i.test(value))
      fail(prop, 'Use numeric logical pixels for ' + key);
  }
  if (display) {
    // Motmot already uses flex layout. CSS display:flex defaults to a row.
    if (!names.has('flexDirection')) edit.overwrite(display.start, display.end, 'flexDirection: "row"');
    else {
      const i = obj.properties.indexOf(display);
      const next = obj.properties[i + 1];
      if (next) edit.remove(display.start, next.start);
      else edit.remove(obj.properties[i - 1].end, display.end);
    }
  }
}

function transformElement(node, edit, local, fail) {
  const { name, attributes: props } = node.openingElement;
  const kind = components.get(name.name);
  if (!kind) fail(name, 'Unsupported Canvas tag <' + name.name + '>');
  edit.overwrite(name.start, name.end, local(kind));
  const end = node.closingElement?.name;
  if (end) edit.overwrite(end.start, end.end, local(kind));
  if (kind !== 'View') {
    const nested = node.children.find((child) => child.type === 'JSXElement' || child.type === 'JSXFragment');
    if (nested) fail(nested, kind + ' only accepts text children');
  }
  for (const attr of props) {
    if (attr.type !== 'JSXAttribute' || attr.name.type !== 'JSXIdentifier')
      fail(attr, 'Use explicit JSX attributes');
    const key = attr.name.name;
    if (key === 'key') continue;
    if (key === 'style') {
      checkStyle(kind, attr, edit, fail);
      continue;
    }
    if (!attributes[kind].includes(key)) fail(attr, 'Unsupported ' + kind + ' attribute "' + key + '"');
    if (key === 'type') {
      const type = literal(attr.value);
      if (kind === 'Input' && type === 'password') edit.overwrite(attr.start, attr.end, 'password');
      else if (type === (kind === 'Input' ? 'text' : 'button')) edit.remove(attr.start, attr.end);
      else fail(attr, 'Unsupported ' + kind + ' type');
    }
    if (key === 'onChange') {
      const value = attr.value;
      if (value?.type !== 'JSXExpressionContainer') fail(attr, 'Use onChange={handler}');
      edit.appendLeft(value.start + 1, local('change') + '((');
      edit.prependRight(value.end - 1, '))');
    }
  }
  if (kind === 'Input' && !props.some((attr) => attr.name.name === 'value')) {
    fail(name, 'Motmot Input requires a controlled value');
  }
}

function canvasName(name, names) {
  return (
    (name.type === 'JSXIdentifier' && names.has(name.name)) ||
    (name.type === 'JSXMemberExpression' && name.property.name === 'Canvas')
  );
}

export function transformJSX(code, file) {
  const ast = parse(code, {
    sourceFilename: file,
    sourceType: 'module',
    plugins: /\.tsx$/i.test(file) ? ['typescript', 'jsx'] : ['jsx'],
    attachComment: false,
  });
  const { program } = ast;
  const start = program.directives[0]?.start ?? program.body[0]?.start ?? 0;
  if (!ast.comments.some((c) => c.type === 'CommentBlock' && c.end <= start && c.value.trim() === '@motmot'))
    return null;

  const canvasNames = new Set(['Canvas']);
  for (const stmt of program.body) {
    if (stmt.type !== 'ImportDeclaration' || stmt.source.value !== 'motmot-react') continue;
    for (const s of stmt.specifiers) {
      if (s.type === 'ImportSpecifier' && s.imported.name === 'Canvas') canvasNames.add(s.local.name);
    }
  }
  const identifiers = new Set();
  const canvases = [];
  const hosts = [];
  traverseFast(ast, (node) => {
    if (node.type === 'Identifier' || node.type === 'JSXIdentifier') identifiers.add(node.name);
    if (node.type !== 'JSXElement') return;
    const name = node.openingElement.name;
    if (canvasName(name, canvasNames)) canvases.push(node);
    else if (name.type === 'JSXIdentifier' && /^[a-z]/.test(name.name)) hosts.push(node);
  });
  const aliases = new Map();
  function local(key) {
    if (aliases.has(key)) return aliases.get(key);
    let alias = 'Motmot_' + key;
    while (identifiers.has(alias)) alias += '_';
    identifiers.add(alias);
    aliases.set(key, alias);
    return alias;
  }
  function fail(node, message) {
    const e = new Error(message + '. Use a native Motmot component or keep DOM outside <Canvas>.');
    e.pos = node.start;
    e.loc = { file, line: node.loc.start.line, column: node.loc.start.column };
    throw e;
  }
  const edit = new MagicString(code);
  for (const node of hosts) {
    if (
      canvases.length &&
      !canvases.some((c) => node.start >= c.openingElement.end && node.end <= c.closingElement?.start)
    )
      continue;
    transformElement(node, edit, local, fail);
  }
  if (!aliases.size) return null;

  const imports = [...aliases].filter(([key]) => key !== 'change').map(([key, name]) => key + ' as ' + name);
  const before = program.directives.at(-1)?.end ?? program.interpreter?.end ?? start;
  let header = '\nimport { ' + imports.join(', ') + ' } from "motmot-react";\n';
  if (aliases.has('change')) {
    // Preserve the familiar controlled input shape without pretending to be a DOM event.
    header +=
      'function ' +
      local('change') +
      '(handle) { return value => { const target = { value }; return handle?.({ target, currentTarget: target }); }; }\n';
  }
  edit.appendLeft(before, header);
  return {
    code: edit.toString(),
    map: edit.generateMap({ source: file, includeContent: true, hires: true }),
  };
}
