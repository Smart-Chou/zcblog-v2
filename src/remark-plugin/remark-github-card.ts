/**
 * remark-github-card — converts:::github[owner/repo] container directives into
 * github components recognizable by rehype-components.
 *
 * Syntax:
 * :::github[owner/repo]
 * :::
 *
 * Legacy syntax compatibility:::github{repo="owner/repo"}
 */
import { remove } from "unist-util-remove";
import { visit } from "unist-util-visit";

export function remarkGithubCard() {
    return (tree: any) => {
        visit(tree, (node, index, parent) => {
            if (
                !parent ||
                index === undefined ||
                node.type !== "containerDirective" ||
                node.name !== "github"
            ) {
                return;
            }

            let repo = "";

            // Extract repo from label [owner/repo]
            remove(node, (child) => {
                if (child.data && "directiveLabel" in child.data && child.data.directiveLabel) {
                    if (
                        "children" in child &&
                        Array.isArray(child.children) &&
                        child.children[0] &&
                        "value" in child.children[0]
                    ) {
                        repo = child.children[0].value.trim();
                    }
                    return true;
                }
                return false;
            });

            if (!repo || !repo.includes("/")) return;

            // Create a node that rehype-components will recognize as <github>
            // with repo as a property
            const wrapper = {
                type: "paragraph",
                data: {
                    hName: "github",
                    hProperties: { repo },
                },
                children: [],
            };

            parent.children[index] = wrapper;
        });
    };
}
