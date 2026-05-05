import type { FrameViewportPreset } from "@/lib/editor/types";

import type {
  ElementBlendMode,
  ElementClipShape,
  FreeElement,
  ResponsiveElementOverride,
  ResponsiveOverrides,
  ResponsiveViewport,
} from "./types";
import { getClipPath } from "./element-visual";

export const RESPONSIVE_VIEWPORTS: ResponsiveViewport[] = [
  "desktop",
  "tablet",
  "mobile",
];

const FONT_WEIGHT_MAP: Record<string, number> = {
  normal: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
};
function fontWeight(value: string) {
  return FONT_WEIGHT_MAP[value] ?? (Number(value) || 400);
}

function cssUrl(value: string) {
  return value.replace(/"/g, '\\"');
}

function importantRules(rules: string[]) {
  return rules.map((rule) => {
    const trimmed = rule.trim();
    if (!trimmed || trimmed.includes("!important")) return trimmed;
    return `${trimmed}!important`;
  });
}

function appendVisualRules(
  rules: string[],
  override: {
    rotation?: number;
    clipShape?: ElementClipShape;
    customClipPath?: string;
    boxShadow?: string;
    filterBlur?: number;
    backdropBlur?: number;
    mixBlendMode?: ElementBlendMode;
  },
) {
  if (override.rotation !== undefined) {
    rules.push(`transform:rotate(${override.rotation}deg)`);
    rules.push("transform-origin:50% 50%");
  }

  if (override.clipShape !== undefined || override.customClipPath !== undefined) {
    const clipPath = getClipPath(override.clipShape, override.customClipPath);
    if (clipPath) {
      rules.push(`clip-path:${clipPath}`);
      rules.push("overflow:hidden");
    } else {
      rules.push("clip-path:none");
    }
  }

  if (override.boxShadow !== undefined) {
    rules.push(override.boxShadow.trim() ? `box-shadow:${override.boxShadow}` : "box-shadow:none");
  }

  if (override.filterBlur !== undefined) {
    rules.push(override.filterBlur > 0 ? `filter:blur(${override.filterBlur}px)` : "filter:none");
  }

  if (override.backdropBlur !== undefined) {
    rules.push(override.backdropBlur > 0 ? `backdrop-filter:blur(${override.backdropBlur}px)` : "backdrop-filter:none");
  }

  if (override.mixBlendMode !== undefined) {
    rules.push(`mix-blend-mode:${override.mixBlendMode}`);
  }
}

export function getResponsiveOverride(
  element: FreeElement,
  viewport?: FrameViewportPreset,
): ResponsiveElementOverride | undefined {
  if (!viewport) return undefined;
  return element.responsive?.[viewport];
}

export function isElementHiddenAtViewport(
  element: FreeElement,
  viewport?: FrameViewportPreset,
): boolean {
  if (!viewport) return false;

  const override = getResponsiveOverride(element, viewport);
  if (override?.visible !== undefined) {
    return override.visible === false;
  }

  if (override?.visible === false) {
    return true;
  }

  if (viewport === "mobile") {
    return element.mobile?.visible === false;
  }

  if (viewport === "desktop") {
    return element.desktop?.visible === false;
  }

  return false;
}

export function resolveElementBox(
  element: FreeElement,
  viewport: FrameViewportPreset | undefined,
  containerWidth: number,
) {
  const override = getResponsiveOverride(element, viewport);
  const usePct = !!(
    element.sectionId &&
    (override?.xPct !== undefined || element.xPct !== undefined)
  );

  const left = usePct
    ? `${(
        ((override?.xPct ?? element.xPct) ??
          ((override?.x ?? element.x) / containerWidth)) * 100
      ).toFixed(3)}%`
    : (override?.x ?? element.x);

  const width = usePct
    ? `${(
        ((override?.widthPct ?? element.widthPct) ??
          ((override?.width ?? element.width) / containerWidth)) * 100
      ).toFixed(3)}%`
    : (override?.width ?? element.width);

  return {
    hidden: isElementHiddenAtViewport(element, viewport),
    left,
    top: override?.y ?? element.y,
    width,
    height: override?.height ?? element.height,
    opacity: override?.opacity ?? element.opacity,
    override,
    usePct,
  };
}

export function resolveElementFrame(
  element: FreeElement,
  viewport: FrameViewportPreset | undefined,
  containerWidth: number,
) {
  const override = getResponsiveOverride(element, viewport);
  const xPct = override?.xPct ?? element.xPct;
  const widthPct = override?.widthPct ?? element.widthPct;
  const usePct = Boolean(element.sectionId);

  return {
    x:
      usePct && xPct !== undefined
        ? xPct * containerWidth
        : override?.x ?? element.x,
    y: override?.y ?? element.y,
    width:
      usePct && widthPct !== undefined
        ? widthPct * containerWidth
        : override?.width ?? element.width,
    height: override?.height ?? element.height,
    opacity: override?.opacity ?? element.opacity,
    override,
  };
}

export function patchViewportOverride(
  element: FreeElement,
  viewport: FrameViewportPreset,
  patch: ResponsiveElementOverride,
): { responsive: ResponsiveOverrides } {
  return {
    responsive: {
      ...(element.responsive ?? {}),
      [viewport]: {
        ...(element.responsive?.[viewport] ?? {}),
        ...patch,
      },
    },
  };
}

function viewportMediaQuery(viewport: ResponsiveViewport) {
  switch (viewport) {
    case "desktop":
      return "@media(min-width:1024px)";
    case "tablet":
      return "@media(min-width:768px) and (max-width:1023px)";
    case "mobile":
      return "@media(max-width:767px)";
  }
}

function buildLegacyRules(
  element: FreeElement,
  viewport: ResponsiveViewport,
  containerWidth: number,
) {
  if (viewport === "mobile" && element.mobile) {
    const rules: string[] = [];
    if (element.mobile.visible === false) {
      rules.push("display:none!important");
    } else {
      if (element.mobile.x !== undefined) {
        if (element.sectionId && element.xPct !== undefined) {
          rules.push(`left:${((element.mobile.x / containerWidth) * 100).toFixed(3)}%`);
        } else {
          rules.push(`left:${element.mobile.x}px`);
        }
      }
      if (element.mobile.y !== undefined) {
        rules.push(`top:${element.mobile.y}px`);
      }
      if (element.mobile.width !== undefined) {
        if (element.sectionId && element.widthPct !== undefined) {
          rules.push(`width:${((element.mobile.width / containerWidth) * 100).toFixed(3)}%`);
        } else {
          rules.push(`width:${element.mobile.width}px`);
        }
      }
      if (element.mobile.height !== undefined) {
        rules.push(`height:${element.mobile.height}px`);
      }
    }
    return { containerRules: rules, innerRules: [] as string[] };
  }

  if (viewport === "desktop" && element.desktop?.visible === false) {
    return { containerRules: ["display:none!important"], innerRules: [] as string[] };
  }

  return { containerRules: [] as string[], innerRules: [] as string[] };
}

export function buildResponsiveCssForElement(
  element: FreeElement,
  containerWidth: number,
) {
  let css = "";

  for (const viewport of RESPONSIVE_VIEWPORTS) {
    const override = element.responsive?.[viewport];
    const query = viewportMediaQuery(viewport);
    const containerRules: string[] = [];
    const innerRules: string[] = [];

      if (override) {
      if (override.visible === false) {
        containerRules.push("display:none!important");
      } else {
        if (override.xPct !== undefined) {
          containerRules.push(`left:${(override.xPct * 100).toFixed(3)}%`);
        } else if (override.x !== undefined) {
          if (element.sectionId && element.xPct !== undefined) {
            containerRules.push(`left:${((override.x / containerWidth) * 100).toFixed(3)}%`);
          } else {
            containerRules.push(`left:${override.x}px`);
          }
        }

        if (override.y !== undefined) {
          containerRules.push(`top:${override.y}px`);
        }

        if (override.widthPct !== undefined) {
          containerRules.push(`width:${(override.widthPct * 100).toFixed(3)}%`);
        } else if (override.width !== undefined) {
          if (element.sectionId && element.widthPct !== undefined) {
            containerRules.push(`width:${((override.width / containerWidth) * 100).toFixed(3)}%`);
          } else {
            containerRules.push(`width:${override.width}px`);
          }
        }

        if (override.height !== undefined) {
          containerRules.push(`height:${override.height}px`);
        }

        if (override.opacity !== undefined) {
          containerRules.push(`opacity:${override.opacity}`);
        }

        appendVisualRules(containerRules, override);
      }

      if (element.type === "text") {
        if (override.fontSize !== undefined) {
          innerRules.push(`font-size:${override.fontSize}px`);
        }
        if (override.fontWeight !== undefined) {
          innerRules.push(`font-weight:${fontWeight(override.fontWeight)}`);
        }
        if (override.fontFamily !== undefined) innerRules.push(`font-family:${override.fontFamily}`);
        if (override.fontStyle !== undefined) innerRules.push(`font-style:${override.fontStyle}`);
        if (override.letterSpacing !== undefined) innerRules.push(`letter-spacing:${override.letterSpacing}px`);
        if (override.textDecoration !== undefined) innerRules.push(`text-decoration:${override.textDecoration}`);
        if (override.textTransform !== undefined) innerRules.push(`text-transform:${override.textTransform}`);
        if (override.color !== undefined) {
          innerRules.push(`color:${override.color}`);
        }
        if (override.textAlign !== undefined) {
          innerRules.push(`text-align:${override.textAlign}`);
        }
        if (override.lineHeight !== undefined) {
          innerRules.push(`line-height:${override.lineHeight}`);
        }
      }

      if (element.type === "rectangle") {
        if (override.fill !== undefined) {
          containerRules.push(`background:${override.fill}`);
        }
        if (override.fillOpacity !== undefined) {
          containerRules.push(`opacity:${override.fillOpacity}`);
        }
        if (override.borderRadius !== undefined) {
          containerRules.push(`border-radius:${override.borderRadius}px`);
        }
        if (override.borderWidth !== undefined) {
          containerRules.push(`border-width:${override.borderWidth}px`);
          containerRules.push("border-style:solid");
        }
        if (override.borderColor !== undefined) {
          containerRules.push(`border-color:${override.borderColor}`);
        }
        if (override.backgroundImageUrl !== undefined) {
          containerRules.push(
            override.backgroundImageUrl.trim()
              ? `background-image:url("${cssUrl(override.backgroundImageUrl)}")`
              : "background-image:none",
          );
        }
        if (override.backgroundImageFit !== undefined) {
          containerRules.push(`background-size:${override.backgroundImageFit}`);
        }
        if (override.backgroundImagePosition !== undefined) {
          containerRules.push(`background-position:${override.backgroundImagePosition}`);
        }
      }

      if (element.type === "image") {
        if (override.objectFit !== undefined) {
          innerRules.push(`object-fit:${override.objectFit}`);
        }
        if (override.objectPosition !== undefined) {
          innerRules.push(`object-position:${override.objectPosition}`);
        }
        if (override.borderRadius !== undefined) {
          innerRules.push(`border-radius:${override.borderRadius}px`);
        }
      }

      if (element.type === "button") {
        if (override.fill !== undefined) {
          containerRules.push(`background:${override.fill}`);
        }
        if (override.textColor !== undefined) {
          containerRules.push(`color:${override.textColor}`);
        }
        if (override.borderRadius !== undefined) {
          containerRules.push(`border-radius:${override.borderRadius}px`);
        }
        if (override.fontSize !== undefined) {
          containerRules.push(`font-size:${override.fontSize}px`);
        }
        if (override.fontWeight !== undefined) {
          containerRules.push(`font-weight:${fontWeight(override.fontWeight)}`);
        }
        if (override.fontFamily !== undefined) containerRules.push(`font-family:${override.fontFamily}`);
        if (override.fontStyle !== undefined) containerRules.push(`font-style:${override.fontStyle}`);
        if (override.letterSpacing !== undefined) containerRules.push(`letter-spacing:${override.letterSpacing}px`);
        if (override.textDecoration !== undefined) containerRules.push(`text-decoration:${override.textDecoration}`);
        if (override.fillOpacity !== undefined) containerRules.push(`opacity:${override.fillOpacity}`);
        if (override.borderWidth !== undefined) {
          containerRules.push(`border-width:${override.borderWidth}px`);
          containerRules.push("border-style:solid");
        }
        if (override.borderColor !== undefined) {
          containerRules.push(`border-color:${override.borderColor}`);
        }
      }

      if (element.type === "vector") {
        if (override.fillOpacity !== undefined) containerRules.push(`opacity:${override.fillOpacity}`);
        if (override.fill !== undefined) innerRules.push(`fill:${override.fill}`);
        if (override.fillOpacity !== undefined) innerRules.push(`fill-opacity:${override.fillOpacity}`);
        if (override.borderColor !== undefined) innerRules.push(`stroke:${override.borderColor}`);
        if (override.borderWidth !== undefined) innerRules.push(`stroke-width:${override.borderWidth}`);
      }
    }

    if (!override) {
      const legacy = buildLegacyRules(element, viewport, containerWidth);
      containerRules.push(...legacy.containerRules);
      innerRules.push(...legacy.innerRules);
    }

    if (containerRules.length > 0) {
      css += `${query}{[data-el-id="${element.id}"]{${importantRules(containerRules).join(";")}}}\n`;
    }

    if (innerRules.length > 0) {
      const innerSelector =
        element.type === "image"
          ? `[data-el-id="${element.id}"] [data-el-inner="image"]`
          : `[data-el-id="${element.id}"] [data-el-inner="${element.type}"]`;
      css += `${query}{${innerSelector}{${importantRules(innerRules).join(";")}}}\n`;
    }
  }

  return css;
}
