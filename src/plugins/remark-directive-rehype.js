import { h } from "hastscript";
import { visit } from "unist-util-visit";

const ALLOWED_DIRECTIVES = new Set([
  "note",
  "tip",
  "important",
  "caution",
  "warning",
  "spoiler",
]);

export function parseDirectiveNode() {
  return (tree, { _data }) => {
    visit(tree, (node) => {
      if (
        node.type === "containerDirective" ||
        node.type === "leafDirective" ||
        node.type === "textDirective"
      ) {
        if (!ALLOWED_DIRECTIVES.has(node.name)) return;
        const data = node.data || (node.data = {});
        node.attributes = node.attributes || {};
        if (
          node.children.length > 0 &&
          node.children[0].data &&
          node.children[0].data.directiveLabel
        ) {
          node.attributes["has-directive-label"] = true;
        }
        const hast = h(node.name, node.attributes);
        data.hName = hast.tagName;
        data.hProperties = hast.properties;
      }
    });
  };
}
