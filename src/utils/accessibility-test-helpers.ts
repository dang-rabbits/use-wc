import { cdp } from "vite-plus/test/browser";

interface AccessibilityTreeNode {
  ignored?: boolean;
  role?: { value: string };
  name?: { value: string };
  description?: { value: string };
  properties?: Array<{ name: string; value: { value: unknown } }>;
}

/** What the browser's accessibility tree says about an element. */
export interface AccessibilityInfo {
  role: string | undefined;
  name: string | undefined;
  description: string | undefined;
  properties: Record<string, unknown>;
}

const PROBE_ATTRIBUTE = "data-accessibility-probe";

/**
 * Reads an element's role, name, description and ARIA properties (such as `selected`, `disabled`, `expanded`,
 * `multiselectable`, `rowindex`) from Chromium's accessibility tree, which, unlike the DOM, includes
 * what elements set through `ElementInternals` and element reference properties.
 */
export async function accessibilityInfo(element: Element): Promise<AccessibilityInfo> {
  const session = cdp();
  element.setAttribute(PROBE_ATTRIBUTE, "");

  try {
    await session.send("DOM.getDocument", { depth: -1, pierce: true });
    const { searchId, resultCount } = await session.send("DOM.performSearch", {
      query: `[${PROBE_ATTRIBUTE}]`,
      includeUserAgentShadowDOM: false,
    });
    const { nodeIds } = await session.send("DOM.getSearchResults", {
      searchId,
      fromIndex: 0,
      toIndex: resultCount,
    });
    await session.send("DOM.discardSearchResults", { searchId });
    const { nodes } = (await session.send("Accessibility.getPartialAXTree", {
      nodeId: nodeIds[0],
      fetchRelatives: false,
    })) as { nodes: AccessibilityTreeNode[] };
    const [node] = nodes;
    const properties = Object.fromEntries(
      (node.properties ?? []).map((property) => [property.name, property.value.value]),
    );

    return {
      role: node.role?.value,
      name: node.name?.value,
      description: node.description?.value,
      properties,
    };
  } finally {
    element.removeAttribute(PROBE_ATTRIBUTE);
  }
}
