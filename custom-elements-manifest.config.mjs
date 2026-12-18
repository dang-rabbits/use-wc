// custom-elements-manifest.config.mjs

import { customElementVsCodePlugin } from "custom-element-vs-code-integration";

export default {
  litelement: true,
  globs: ["src/elements/**/*.ts", "!src/elements/**/*.stories.ts"],
  plugins: [
    {
      name: "web-components-inherited-private-members-filter",
      packageLinkPhase({ customElementsManifest }) {
        for (const module of customElementsManifest.modules) {
          for (const declaration of module.declarations ?? []) {
            if (declaration.members) {
              declaration.members = declaration.members.filter((member) => !member.privacy);
            }
          }
        }
      },
    },
    {
      name: "web-components-private-fields-filter",
      analyzePhase({ ts, node, moduleDoc }) {
        switch (node.kind) {
          case ts.SyntaxKind.ClassDeclaration: {
            const className = node.name.getText();
            const classDoc = moduleDoc?.declarations?.find(
              (declaration) => declaration.name === className,
            );

            if (classDoc?.members) {
              classDoc.members = classDoc.members.filter(
                (member) =>
                  !member.privacy && !["formAssociated", "shadowRootOptions"].includes(member.name),
              );
            }
          }
        }
      },
    },
    {
      name: "defaulted-property",
      analyzePhase({ ts, node, moduleDoc }) {
        if (node.kind !== ts.SyntaxKind.PropertyDeclaration) {
          return;
        }

        const decorator = ts
          .getDecorators?.(node)
          ?.find(
            (candidate) =>
              ts.isCallExpression(candidate.expression) &&
              candidate.expression.expression.getText() === "defaultedProperty",
          );

        if (!decorator) {
          return;
        }

        const classNode = node.parent;
        const className = classNode.name?.getText();
        const classDoc = moduleDoc?.declarations?.find(
          (declaration) => declaration.name === className,
        );

        if (!classDoc) {
          return;
        }

        const name = node.name.getText();
        const defaultValue = decorator.expression.arguments[0]?.getText();
        const type = node.type ? { text: node.type.getText() } : { text: "string" };
        const member = classDoc.members?.find((candidate) => candidate.name === name);

        if (member) {
          Object.assign(member, { type, default: defaultValue, attribute: name, reflects: true });
        } else {
          classDoc.members = [
            ...(classDoc.members ?? []),
            { kind: "field", name, type, default: defaultValue, attribute: name, reflects: true },
          ];
        }

        const attributes = (classDoc.attributes ?? []).filter(
          (attribute) => attribute.name !== name,
        );
        classDoc.attributes = [
          ...attributes,
          { name, type, default: defaultValue, fieldName: name },
        ];
      },
    },
    customElementVsCodePlugin(),
  ],
};
