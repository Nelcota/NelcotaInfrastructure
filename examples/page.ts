const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

// Fails with a clear message when the HTML and the code no longer match.
export function getElement<Kind extends Element>(id: string, kind: new () => Kind): Kind {
  const element = document.getElementById(id);

  if (!(element instanceof kind)) {
    throw new Error(`Missing element or wrong type: #${id}`);
  }

  return element;
}

export function createElement(tag: string, className: string, text = ""): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;

  return element;
}

export function createRadio(name: string, value: string, checked: boolean): HTMLInputElement {
  const input = document.createElement("input");
  Object.assign(input, { type: "radio", name, value, checked });

  return input;
}

export function addShape<Tag extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: Tag,
  attributes: Record<string, string | number>,
): SVGElementTagNameMap[Tag] {
  const shape = document.createElementNS(SVG_NAMESPACE, tag);

  for (const [name, value] of Object.entries(attributes)) {
    shape.setAttribute(name, String(value));
  }

  parent.append(shape);

  return shape;
}
