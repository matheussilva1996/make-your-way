export const $ = (selector) => document.querySelector(selector);

// Cria um elemento. Texto entra sempre como texto (nomes de jogadores nunca viram HTML).
export function el(tag, { class: name, text, on, style, ...attributes } = {}, ...children) {
  const node = document.createElement(tag);
  if (name) node.className = name;
  if (text !== undefined) node.textContent = text;
  if (style) for (const [key, value] of Object.entries(style)) node.style.setProperty(key, value);
  if (on) node.addEventListener('click', on);
  for (const [key, value] of Object.entries(attributes)) {
    if (value === true) node.setAttribute(key, '');
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child != null));
  return node;
}
