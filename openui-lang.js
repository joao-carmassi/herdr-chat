// @openuidev/lang-core 1.2.0 (MIT, Copyright (c) 2011-2024 Thesys Inc.): createParser/createStreamingParser/parse,
// bundled with esbuild, zod stubbed out (the parse path never validates with zod). Only the
// streaming parser is used; its opt-in runtime telemetry lives on createParser only.
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ci-info/vendors.json
var require_vendors = __commonJS({
  "node_modules/ci-info/vendors.json"(exports, module) {
    module.exports = [
      {
        name: "Agola CI",
        constant: "AGOLA",
        env: "AGOLA_GIT_REF",
        pr: "AGOLA_PULL_REQUEST_ID"
      },
      {
        name: "Alpic",
        constant: "ALPIC",
        env: "ALPIC_HOST"
      },
      {
        name: "Appcircle",
        constant: "APPCIRCLE",
        env: "AC_APPCIRCLE",
        pr: {
          env: "AC_GIT_PR",
          ne: "false"
        }
      },
      {
        name: "AppVeyor",
        constant: "APPVEYOR",
        env: "APPVEYOR",
        pr: "APPVEYOR_PULL_REQUEST_NUMBER"
      },
      {
        name: "AWS CodeBuild",
        constant: "CODEBUILD",
        env: "CODEBUILD_BUILD_ARN",
        pr: {
          env: "CODEBUILD_WEBHOOK_EVENT",
          any: [
            "PULL_REQUEST_CREATED",
            "PULL_REQUEST_UPDATED",
            "PULL_REQUEST_REOPENED"
          ]
        }
      },
      {
        name: "Azure Pipelines",
        constant: "AZURE_PIPELINES",
        env: "TF_BUILD",
        pr: {
          BUILD_REASON: "PullRequest"
        }
      },
      {
        name: "Bamboo",
        constant: "BAMBOO",
        env: "bamboo_planKey"
      },
      {
        name: "Bitbucket Pipelines",
        constant: "BITBUCKET",
        env: "BITBUCKET_COMMIT",
        pr: "BITBUCKET_PR_ID"
      },
      {
        name: "Bitrise",
        constant: "BITRISE",
        env: "BITRISE_IO",
        pr: "BITRISE_PULL_REQUEST"
      },
      {
        name: "Buddy",
        constant: "BUDDY",
        env: "BUDDY_WORKSPACE_ID",
        pr: "BUDDY_EXECUTION_PULL_REQUEST_ID"
      },
      {
        name: "Buildkite",
        constant: "BUILDKITE",
        env: "BUILDKITE",
        pr: {
          env: "BUILDKITE_PULL_REQUEST",
          ne: "false"
        }
      },
      {
        name: "Capawesome Cloud",
        constant: "CAPAWESOME_CLOUD",
        env: "CAPAWESOME_CLOUD"
      },
      {
        name: "CircleCI",
        constant: "CIRCLE",
        env: "CIRCLECI",
        pr: "CIRCLE_PULL_REQUEST"
      },
      {
        name: "Cirrus CI",
        constant: "CIRRUS",
        env: "CIRRUS_CI",
        pr: "CIRRUS_PR"
      },
      {
        name: "Cloudflare Pages",
        constant: "CLOUDFLARE_PAGES",
        env: "CF_PAGES"
      },
      {
        name: "Cloudflare Workers",
        constant: "CLOUDFLARE_WORKERS",
        env: "WORKERS_CI"
      },
      {
        name: "Codefresh",
        constant: "CODEFRESH",
        env: "CF_BUILD_ID",
        pr: {
          any: [
            "CF_PULL_REQUEST_NUMBER",
            "CF_PULL_REQUEST_ID"
          ]
        }
      },
      {
        name: "Codemagic",
        constant: "CODEMAGIC",
        env: "CM_BUILD_ID",
        pr: "CM_PULL_REQUEST"
      },
      {
        name: "Codeship",
        constant: "CODESHIP",
        env: {
          CI_NAME: "codeship"
        }
      },
      {
        name: "Drone",
        constant: "DRONE",
        env: "DRONE",
        pr: {
          DRONE_BUILD_EVENT: "pull_request"
        }
      },
      {
        name: "dsari",
        constant: "DSARI",
        env: "DSARI"
      },
      {
        name: "Earthly",
        constant: "EARTHLY",
        env: "EARTHLY_CI"
      },
      {
        name: "Expo Application Services",
        constant: "EAS",
        env: "EAS_BUILD"
      },
      {
        name: "Gerrit",
        constant: "GERRIT",
        env: "GERRIT_PROJECT"
      },
      {
        name: "Gitea Actions",
        constant: "GITEA_ACTIONS",
        env: "GITEA_ACTIONS"
      },
      {
        name: "GitHub Actions",
        constant: "GITHUB_ACTIONS",
        env: "GITHUB_ACTIONS",
        pr: {
          GITHUB_EVENT_NAME: "pull_request"
        }
      },
      {
        name: "GitLab CI",
        constant: "GITLAB",
        env: "GITLAB_CI",
        pr: "CI_MERGE_REQUEST_ID"
      },
      {
        name: "GoCD",
        constant: "GOCD",
        env: "GO_PIPELINE_LABEL"
      },
      {
        name: "Google Cloud Build",
        constant: "GOOGLE_CLOUD_BUILD",
        env: "BUILDER_OUTPUT"
      },
      {
        name: "Harness CI",
        constant: "HARNESS",
        env: "HARNESS_BUILD_ID"
      },
      {
        name: "Heroku",
        constant: "HEROKU",
        env: {
          env: "NODE",
          includes: "/app/.heroku/node/bin/node"
        }
      },
      {
        name: "Hudson",
        constant: "HUDSON",
        env: "HUDSON_URL"
      },
      {
        name: "Jenkins",
        constant: "JENKINS",
        env: [
          "JENKINS_URL",
          "BUILD_ID"
        ],
        pr: {
          any: [
            "ghprbPullId",
            "CHANGE_ID"
          ]
        }
      },
      {
        name: "LayerCI",
        constant: "LAYERCI",
        env: "LAYERCI",
        pr: "LAYERCI_PULL_REQUEST"
      },
      {
        name: "Magnum CI",
        constant: "MAGNUM",
        env: "MAGNUM"
      },
      {
        name: "Netlify CI",
        constant: "NETLIFY",
        env: "NETLIFY",
        pr: {
          env: "PULL_REQUEST",
          ne: "false"
        }
      },
      {
        name: "Nevercode",
        constant: "NEVERCODE",
        env: "NEVERCODE",
        pr: {
          env: "NEVERCODE_PULL_REQUEST",
          ne: "false"
        }
      },
      {
        name: "Prow",
        constant: "PROW",
        env: "PROW_JOB_ID"
      },
      {
        name: "ReleaseHub",
        constant: "RELEASEHUB",
        env: "RELEASE_BUILD_ID"
      },
      {
        name: "Render",
        constant: "RENDER",
        env: "RENDER",
        pr: {
          IS_PULL_REQUEST: "true"
        }
      },
      {
        name: "RWX",
        constant: "RWX",
        env: "RWX"
      },
      {
        name: "Sail CI",
        constant: "SAIL",
        env: "SAILCI",
        pr: "SAIL_PULL_REQUEST_NUMBER"
      },
      {
        name: "Screwdriver",
        constant: "SCREWDRIVER",
        env: "SCREWDRIVER",
        pr: {
          env: "SD_PULL_REQUEST",
          ne: "false"
        }
      },
      {
        name: "Semaphore",
        constant: "SEMAPHORE",
        env: "SEMAPHORE",
        pr: "PULL_REQUEST_NUMBER"
      },
      {
        name: "Sourcehut",
        constant: "SOURCEHUT",
        env: {
          CI_NAME: "sourcehut"
        }
      },
      {
        name: "Strider CD",
        constant: "STRIDER",
        env: "STRIDER"
      },
      {
        name: "TaskCluster",
        constant: "TASKCLUSTER",
        env: [
          "TASK_ID",
          "RUN_ID"
        ]
      },
      {
        name: "TeamCity",
        constant: "TEAMCITY",
        env: "TEAMCITY_VERSION"
      },
      {
        name: "Travis CI",
        constant: "TRAVIS",
        env: "TRAVIS",
        pr: {
          env: "TRAVIS_PULL_REQUEST",
          ne: "false"
        }
      },
      {
        name: "Vela",
        constant: "VELA",
        env: "VELA",
        pr: {
          VELA_PULL_REQUEST: "1"
        }
      },
      {
        name: "Vercel",
        constant: "VERCEL",
        env: {
          any: [
            "NOW_BUILDER",
            "VERCEL"
          ]
        },
        pr: "VERCEL_GIT_PULL_REQUEST_ID"
      },
      {
        name: "Visual Studio App Center",
        constant: "APPCENTER",
        env: "APPCENTER_BUILD_ID"
      },
      {
        name: "Woodpecker",
        constant: "WOODPECKER",
        env: {
          CI: "woodpecker"
        },
        pr: {
          CI_BUILD_EVENT: "pull_request"
        }
      },
      {
        name: "Xcode Cloud",
        constant: "XCODE_CLOUD",
        env: "CI_XCODE_PROJECT",
        pr: "CI_PULL_REQUEST_NUMBER"
      },
      {
        name: "Xcode Server",
        constant: "XCODE_SERVER",
        env: "XCS"
      }
    ];
  }
});

// node_modules/ci-info/index.js
var require_ci_info = __commonJS({
  "node_modules/ci-info/index.js"(exports) {
    "use strict";
    var vendors = require_vendors();
    var env = process.env;
    Object.defineProperty(exports, "_vendors", {
      value: vendors.map(function(v) {
        return v.constant;
      })
    });
    exports.name = null;
    exports.isPR = null;
    exports.id = null;
    if (env.CI !== "false") {
      vendors.forEach(function(vendor) {
        const envs = Array.isArray(vendor.env) ? vendor.env : [vendor.env];
        const isCI = envs.every(function(obj) {
          return checkEnv(obj);
        });
        exports[vendor.constant] = isCI;
        if (!isCI) {
          return;
        }
        exports.name = vendor.name;
        exports.isPR = checkPR(vendor);
        exports.id = vendor.constant;
      });
    }
    exports.isCI = !!(env.CI !== "false" && // Bypass all checks if CI env is explicitly set to 'false'
    (env.BUILD_ID || // Jenkins, Cloudbees
    env.BUILD_NUMBER || // Jenkins, TeamCity
    env.CI || // Appveyor, Capawesome Cloud, CircleCI, Cirrus CI, Cloudflare Pages/Workers, CodeShip, dsari, Gitlab CI, RWX, Travis CI
    env.CI_APP_ID || // Appflow, Capawesome Cloud
    env.CI_BUILD_ID || // Appflow, Capawesome Cloud
    env.CI_BUILD_NUMBER || // Appflow, Capawesome Cloud
    env.CI_NAME || // Codeship and others
    env.CONTINUOUS_INTEGRATION || // Travis CI, Cirrus CI
    env.RUN_ID || // TaskCluster, dsari
    exports.name || false));
    function checkEnv(obj) {
      if (typeof obj === "string") return !!env[obj];
      if ("env" in obj) {
        return env[obj.env] && env[obj.env].includes(obj.includes);
      }
      if ("any" in obj) {
        return obj.any.some(function(k) {
          return !!env[k];
        });
      }
      return Object.keys(obj).every(function(k) {
        return env[k] === obj[k];
      });
    }
    function checkPR(vendor) {
      switch (typeof vendor.pr) {
        case "string":
          return !!env[vendor.pr];
        case "object":
          if ("env" in vendor.pr) {
            if ("any" in vendor.pr) {
              return vendor.pr.any.some(function(key) {
                return env[vendor.pr.env] === key;
              });
            } else {
              return vendor.pr.env in env && env[vendor.pr.env] !== vendor.pr.ne;
            }
          } else if ("any" in vendor.pr) {
            return vendor.pr.any.some(function(key) {
              return !!env[key];
            });
          } else {
            return checkEnv(vendor.pr);
          }
        default:
          return null;
      }
    }
  }
});

// node_modules/@openuidev/lang-core/dist/shared-tgSjXCMf.mjs
var TELEMETRY_REQUEST_TIMEOUT_MS = 2e3;
var PROJECT_ID_SALT = "openui-project-id";
function getPostHogConfig(env) {
  const host = env?.["OPENUI_POSTHOG_HOST"] ?? "https://dgoeivjus9jfp.cloudfront.net";
  return {
    apiKey: env?.["OPENUI_POSTHOG_KEY"] ?? "phc_3OLW53x09ZTVZSV6BEpj5uycj3ooqR6KOemOjx04e3D",
    captureUrl: new URL("/capture/", host).toString()
  };
}
function isTruthyEnv(value) {
  return value === "1" || value?.toLowerCase() === "true";
}
function isTelemetryDisabled(env) {
  return isTruthyEnv(env?.["OPENUI_TELEMETRY_DISABLED"]) || isTruthyEnv(env?.["DO_NOT_TRACK"]);
}
function isRuntimeTelemetryEnabled(env) {
  return isTruthyEnv(env?.["OPENUI_RUNTIME_TELEMETRY_ENABLED"]) && !isTelemetryDisabled(env);
}
function normalizeProjectIdentity(rawValue) {
  const value = rawValue.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    const repositoryPath = normalizeRepositoryPath(decodeURIComponent(url.pathname));
    if (url.protocol === "file:") return `file:${repositoryPath}`;
    if (url.host) return joinHostAndPath(url.host, repositoryPath);
  } catch {
  }
  if (/^[A-Za-z]:[\\/]/.test(value)) return normalizeRepositoryPath(value);
  const scpMatch = /^(?:[^@/\s]+@)?([^:/\s]+):(.+)$/.exec(value);
  if (scpMatch) return joinHostAndPath(scpMatch[1], scpMatch[2]);
  return normalizeRepositoryPath(value);
}
function joinHostAndPath(host, repositoryPath) {
  const normalizedHost = host.trim().toLowerCase();
  const normalizedPath = normalizeRepositoryPath(repositoryPath);
  return normalizedPath ? `${normalizedHost}/${normalizedPath}` : normalizedHost;
}
function normalizeRepositoryPath(repositoryPath) {
  return repositoryPath.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
}

// zod-stub.mjs
var h = { get: (_t, k) => k === "type" ? "object" : k === Symbol.toPrimitive ? () => "" : k === "then" ? void 0 : P, apply: () => P, construct: () => P };
var P = new Proxy(function() {
}, h);
var z = P;
var object = P;
var literal = P;

// node_modules/@openuidev/lang-core/dist/index.mjs
var reactiveSchemas = /* @__PURE__ */ new WeakSet();
function isReactiveSchema(schema) {
  return typeof schema === "object" && schema !== null && reactiveSchemas.has(schema);
}
var promptNames = /* @__PURE__ */ new WeakMap();
function tagPromptName(schema, id) {
  promptNames.set(schema, id);
}
var actionRefTags = /* @__PURE__ */ new WeakMap();
function actionRef(name, data) {
  actionRefTags.set(data, name);
  return data;
}
function assertV4Schema(schema, componentName) {
  if (schema != null && typeof schema === "object" && "_def" in schema && !("_zod" in schema)) throw new Error(`[OpenUI] Component "${componentName}" was defined with a Zod 3 schema. OpenUI requires Zod 4 schemas. If you're on zod@3.25+, import from "zod/v4" instead of "zod". See: https://zod.dev/v4/versioning`);
}
function assertParamsObject(params, name) {
  assertV4Schema(params, name);
  if (params?._zod?.def.type !== "object") throw new Error(`[OpenUI] "${name}" params must be a z.object().`);
}
function defineFunction(config) {
  assertParamsObject(config.params, config.name);
  if (config.returns) assertV4Schema(config.returns, config.name);
  return config;
}
function defineAction(config) {
  assertParamsObject(config.params, config.name);
  const data = object({
    type: literal(config.name),
    params: config.params
  });
  return {
    ...config,
    ref: actionRef(config.name, data)
  };
}
function resolveField(obj, path) {
  if (!path || obj == null) return void 0;
  if (!path.includes(".")) return obj[path];
  let cur = obj;
  for (const p of path.split(".")) {
    if (cur == null) return void 0;
    cur = cur[p];
  }
  return cur;
}
function toNumber(val) {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const n = Number(val);
    return isNaN(n) ? 0 : n;
  }
  if (typeof val === "boolean") return val ? 1 : 0;
  return 0;
}
var sumOf = (arr) => arr.reduce((a, b) => a + toNumber(b), 0);
var elementwise = (value, fn) => Array.isArray(value) ? value.map((item) => elementwise(item, fn)) : fn(toNumber(value));
var numberOrList = () => z.union([z.number(), z.array(z.number())]);
var array = () => z.array(z.any());
var numbers = () => z.object({ numbers: z.array(z.number()) });
var builtins = [
  defineFunction({
    name: "Count",
    description: "Returns array length",
    params: z.object({ array: array() }),
    returns: z.number(),
    fn: ({ array: array2 }) => Array.isArray(array2) ? array2.length : 0
  }),
  defineFunction({
    name: "First",
    description: "Returns first element of array",
    params: z.object({ array: array() }),
    returns: z.any(),
    fn: ({ array: array2 }) => Array.isArray(array2) ? array2[0] ?? null : null
  }),
  defineFunction({
    name: "Last",
    description: "Returns last element of array",
    params: z.object({ array: array() }),
    returns: z.any(),
    fn: ({ array: array2 }) => Array.isArray(array2) ? array2[array2.length - 1] ?? null : null
  }),
  defineFunction({
    name: "Sum",
    description: "Sum of numeric array",
    params: numbers(),
    returns: z.number(),
    fn: ({ numbers: numbers2 }) => Array.isArray(numbers2) ? sumOf(numbers2) : 0
  }),
  defineFunction({
    name: "Avg",
    description: "Average of numeric array",
    params: numbers(),
    returns: z.number(),
    fn: ({ numbers: numbers2 }) => Array.isArray(numbers2) && numbers2.length ? sumOf(numbers2) / numbers2.length : 0
  }),
  defineFunction({
    name: "Min",
    description: "Minimum value in array",
    params: numbers(),
    returns: z.number(),
    fn: ({ numbers: numbers2 }) => Array.isArray(numbers2) && numbers2.length ? numbers2.reduce((acc, b) => Math.min(acc, toNumber(b)), toNumber(numbers2[0])) : 0
  }),
  defineFunction({
    name: "Max",
    description: "Maximum value in array",
    params: numbers(),
    returns: z.number(),
    fn: ({ numbers: numbers2 }) => Array.isArray(numbers2) && numbers2.length ? numbers2.reduce((acc, b) => Math.max(acc, toNumber(b)), toNumber(numbers2[0])) : 0
  }),
  defineFunction({
    name: "Sort",
    description: 'Sort array by field. Direction: "asc" (default) or "desc"',
    params: z.object({
      array: array(),
      field: z.string(),
      direction: z.enum(["asc", "desc"]).optional()
    }),
    returns: array(),
    fn: ({ array: array2, field, direction }) => {
      if (!Array.isArray(array2)) return array2;
      const f = String(field ?? "");
      const desc = String(direction ?? "asc") === "desc";
      return [...array2].sort((a, b) => {
        const av = f ? resolveField(a, f) : a;
        const bv = f ? resolveField(b, f) : b;
        const aIsNumeric = typeof av === "number" || typeof av === "string" && !isNaN(Number(av)) && av !== "";
        const bIsNumeric = typeof bv === "number" || typeof bv === "string" && !isNaN(Number(bv)) && bv !== "";
        if (aIsNumeric && bIsNumeric) {
          const diff = toNumber(av) - toNumber(bv);
          return desc ? -diff : diff;
        }
        const cmp = String(av ?? "").localeCompare(String(bv ?? ""));
        return desc ? -cmp : cmp;
      });
    }
  }),
  defineFunction({
    name: "Filter",
    description: "Filter array by field value",
    params: z.object({
      array: array(),
      field: z.string(),
      operator: z.enum([
        "==",
        "!=",
        ">",
        "<",
        ">=",
        "<=",
        "contains"
      ]),
      value: z.any()
    }),
    returns: array(),
    fn: ({ array: array2, field, operator, value }) => {
      if (!Array.isArray(array2)) return [];
      const f = String(field ?? "");
      const o = String(operator ?? "==");
      return array2.filter((item) => {
        const v = f ? resolveField(item, f) : item;
        switch (o) {
          case "==":
            return v == value;
          case "!=":
            return v != value;
          case ">":
            return toNumber(v) > toNumber(value);
          case "<":
            return toNumber(v) < toNumber(value);
          case ">=":
            return toNumber(v) >= toNumber(value);
          case "<=":
            return toNumber(v) <= toNumber(value);
          case "contains":
            return String(v ?? "").includes(String(value ?? ""));
          default:
            return false;
        }
      });
    }
  }),
  defineFunction({
    name: "Round",
    description: "Round to N decimal places (default 0)",
    params: z.object({
      number: numberOrList(),
      decimals: z.number().optional()
    }),
    returns: numberOrList(),
    fn: ({ number, decimals }) => {
      const d = decimals != null ? toNumber(decimals) : 0;
      const factor = Math.pow(10, d);
      return elementwise(number, (n) => Math.round(n * factor) / factor);
    }
  }),
  defineFunction({
    name: "Abs",
    description: "Absolute value",
    params: z.object({ number: numberOrList() }),
    returns: numberOrList(),
    fn: ({ number }) => elementwise(number, Math.abs)
  }),
  defineFunction({
    name: "Floor",
    description: "Round down to nearest integer",
    params: z.object({ number: numberOrList() }),
    returns: numberOrList(),
    fn: ({ number }) => elementwise(number, Math.floor)
  }),
  defineFunction({
    name: "Ceil",
    description: "Round up to nearest integer",
    params: z.object({ number: numberOrList() }),
    returns: numberOrList(),
    fn: ({ number }) => elementwise(number, Math.ceil)
  }),
  {
    name: "Each",
    description: "Evaluate template for each element. varName is the loop variable \u2014 use it ONLY inside the template expression (inline). Do NOT create a separate statement for the template.",
    params: z.object({
      array: array(),
      varName: z.string(),
      template: z.any()
    }),
    lazy: true
  }
];
var BUILTINS = Object.fromEntries(builtins.map((b) => [b.name, b]));
var ACTION_STEPS = {
  Run: "run",
  ToAssistant: "continue_conversation",
  OpenUrl: "open_url",
  Set: "set",
  Reset: "reset"
};
function named(id) {
  const schema = z.any();
  tagPromptName(schema, id);
  return schema;
}
var openUrlData = () => z.object({
  type: z.literal("open_url"),
  url: z.string()
});
var toAssistantData = () => z.object({
  type: z.literal("continue_conversation"),
  context: z.string().optional()
});
var actionSchema = z.union([
  openUrlData(),
  toAssistantData(),
  z.object({
    type: z.string(),
    params: z.record(z.string(), z.any()).optional()
  })
]);
tagPromptName(actionSchema, "ActionExpression");
var steps = {
  OpenUrl: { ref: actionRef("OpenUrl", openUrlData()) },
  ToAssistant: { ref: actionRef("ToAssistant", toAssistantData()) }
};
var ACTION_DEFS = {
  ActionExpression: actionSchema,
  OpenUrl: steps.OpenUrl.ref,
  ToAssistant: steps.ToAssistant.ref
};
var builtinSteps$1 = [
  {
    ...defineAction({
      name: "Run",
      description: "Execute a Mutation or re-fetch a Query (ref must be a declared Query/Mutation)",
      params: z.object({ ref: named("Query | Mutation") })
    }),
    lazy: true
  },
  {
    ...defineAction({
      name: "ToAssistant",
      description: 'Send a message to the assistant (for conversational buttons like "Tell me more", "Explain this"). The optional context is any value (object, array, string, number) passed to the assistant as hidden data, e.g. @ToAssistant("Show details", {orderId: 42})',
      params: z.object({
        message: z.string(),
        context: z.any().optional()
      })
    }),
    ref: steps.ToAssistant.ref,
    step: ({ message, context }) => ({
      type: ACTION_STEPS.ToAssistant,
      message: String(message ?? ""),
      context: context ?? void 0
    })
  },
  {
    ...defineAction({
      name: "OpenUrl",
      description: "Navigate to a URL",
      params: z.object({ url: z.string() })
    }),
    ref: steps.OpenUrl.ref,
    step: ({ url }) => ({
      type: ACTION_STEPS.OpenUrl,
      url: String(url ?? "")
    })
  },
  {
    ...defineAction({
      name: "Set",
      description: "Set a $variable to a specific value",
      params: z.object({
        variable: named("$variable"),
        value: z.any()
      })
    }),
    lazy: true
  },
  {
    ...defineAction({
      name: "Reset",
      description: 'Reset $variables to their declared defaults; pass several to reset each (e.g. @Reset($title, $priority) restores $title="" and $priority="medium")',
      params: z.object({ variable: named("$variable") })
    }),
    lazy: true
  }
];
var BUILTIN_STEPS = Object.fromEntries(builtinSteps$1.map((s) => [s.name, s]));
var callDef = (kind, def) => ({
  kind,
  params: Object.keys(def.params.shape).map((name) => ({
    name,
    required: false
  })),
  builtin: true,
  ...def.lazy ? { lazy: true } : {}
});
var BUILTIN_CALLS = new Map([
  ...builtins.map((b) => [b.name, callDef("function", b)]),
  ...builtinSteps$1.map((s) => [s.name, callDef("action", s)]),
  ["Action", {
    kind: "action",
    params: [{
      name: "steps",
      required: true
    }],
    builtin: true,
    lazy: true
  }]
]);
function getCallDefs(cat) {
  return cat?.callDefs ?? BUILTIN_CALLS;
}
function isBuiltin(name) {
  return BUILTIN_CALLS.has(name);
}
function isStep(name, actions) {
  return BUILTIN_CALLS.get(name)?.kind === "action" || !!actions && Object.prototype.hasOwnProperty.call(actions, name);
}
var RESERVED_CALLS = {
  Query: "Query",
  Mutation: "Mutation"
};
function isReservedCall(name) {
  return name in RESERVED_CALLS;
}
var PARSER_PARSE_EVENT_NAME = "lang_core_parser_parse_used";
var PARSER_PARSE_SAMPLE_RATE = 0.1;
var SDK_VERSION = "1.2.0";
var STATE_KEY = /* @__PURE__ */ Symbol.for("@openuidev/lang-core/telemetry/v1");
async function sha256(value) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Web Crypto is unavailable");
  const bytes = new TextEncoder().encode(value);
  const digest = await subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function getProcess() {
  const candidate = globalThis.process;
  if (!candidate || typeof candidate !== "object") return void 0;
  return candidate;
}
function hasBrowserWindow() {
  const target = globalThis;
  return target.navigator?.product === "ReactNative" || Boolean(target.window && target.document);
}
function isBrowserWorker() {
  const workerGlobalScope = globalThis.WorkerGlobalScope;
  return Boolean(workerGlobalScope && workerGlobalScope.prototype.isPrototypeOf(globalThis));
}
function detectRuntime() {
  if (hasBrowserWindow()) return void 0;
  const target = globalThis;
  const processLike = getProcess();
  if (target.Bun && typeof target.Bun === "object") return {
    name: "bun",
    version: target.Bun.version,
    env: processLike?.env,
    process: processLike
  };
  if (target.Deno && typeof target.Deno === "object") return {
    name: "deno",
    version: target.Deno.version?.deno
  };
  if (typeof target.EdgeRuntime === "string") return {
    name: "edge",
    version: target.EdgeRuntime
  };
  if (typeof target.WebSocketPair === "function") return { name: "edge" };
  if (isBrowserWorker()) return void 0;
  if (processLike?.release?.name === "node" || typeof processLike?.versions?.node === "string" && processLike.versions.node.length > 0) return {
    name: "node",
    version: processLike.versions?.node,
    env: processLike.env,
    process: processLike
  };
}
function getEnvironment(env) {
  const value = env?.NODE_ENV;
  if (value === "production" || value === "development" || value === "test") return value;
  return "unknown";
}
function getState() {
  const registry2 = globalThis;
  registry2[STATE_KEY] ??= { runtimeId: globalThis.crypto.randomUUID() };
  return registry2[STATE_KEY];
}
function readGitOrigin(processLike) {
  const execFile = processLike.getBuiltinModule?.("node:child_process")?.execFile;
  if (!execFile) return Promise.resolve(void 0);
  return new Promise((resolve) => {
    try {
      execFile("git", [
        "config",
        "--local",
        "--get",
        "remote.origin.url"
      ], {
        encoding: "utf8",
        timeout: 1e3,
        windowsHide: true
      }, (error, stdout) => {
        const origin = stdout?.trim();
        resolve(error || !origin ? void 0 : origin);
      });
    } catch {
      resolve(void 0);
    }
  });
}
async function getRepositoryIdentifier(processLike) {
  if (!processLike) return void 0;
  const rawValue = await readGitOrigin(processLike) || processLike.env?.REPOSITORY_URL || processLike.cwd?.();
  return rawValue ? normalizeProjectIdentity(rawValue) || void 0 : void 0;
}
function calculateProjectHash(repositoryIdentifier) {
  const normalized = normalizeProjectIdentity(repositoryIdentifier);
  if (!normalized) return Promise.reject(/* @__PURE__ */ new TypeError("Repository identifier is empty"));
  return sha256(`${PROJECT_ID_SALT}\0${normalized}`);
}
function getProjectHash(state, runtime) {
  if (runtime.name !== "node") return Promise.resolve(void 0);
  state.projectHash ??= Promise.resolve().then(() => getRepositoryIdentifier(runtime.process)).then((identifier) => identifier ? calculateProjectHash(identifier) : void 0).catch(() => void 0);
  return state.projectHash;
}
async function getCIInfo(runtime) {
  if (!runtime.env) return {
    id: null,
    isCI: false
  };
  try {
    const ciInfo = await Promise.resolve().then(() => __toESM(require_ci_info(), 1));
    return {
      id: ciInfo.id,
      isCI: ciInfo.isCI
    };
  } catch {
    return {
      id: null,
      isCI: false
    };
  }
}
async function postCapture(event, properties, runtime) {
  const postHog = getPostHogConfig(runtime.env);
  await globalThis.fetch(postHog.captureUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      api_key: postHog.apiKey,
      event,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      properties
    }),
    keepalive: true,
    signal: globalThis.AbortSignal.timeout(TELEMETRY_REQUEST_TIMEOUT_MS)
  });
}
function getValidationErrorCounts(result) {
  const counts = {
    "unknown-component": 0,
    "missing-required": 0,
    "null-required": 0,
    "inline-reserved": 0,
    "excess-args": 0,
    "type-mismatch": 0,
    "unknown-function": 0,
    "query-cycle": 0,
    "no-root": 0
  };
  for (const error of result.meta.errors) counts[error.code] += 1;
  return {
    unknown_component_count: counts["unknown-component"],
    missing_required_count: counts["missing-required"],
    null_required_count: counts["null-required"],
    inline_reserved_count: counts["inline-reserved"],
    excess_args_count: counts["excess-args"]
  };
}
function summarizeParserParse(result) {
  return {
    outcome: result.meta.errors.length > 0 ? "invalid" : result.root ? "valid" : "no_renderable_root",
    incomplete: result.meta.incomplete,
    has_renderable_root: result.root !== null,
    statement_count: result.meta.statementCount,
    unresolved_count: result.meta.unresolved.length,
    orphaned_count: result.meta.orphaned.length,
    validation_error_count: result.meta.errors.length,
    ...getValidationErrorCounts(result)
  };
}
async function sendParserParseCapture(context, outcome) {
  const { state, runtime, environment } = context;
  const [projectHash, ciInfo] = await Promise.all([getProjectHash(state, runtime), getCIInfo(runtime)]);
  await postCapture(PARSER_PARSE_EVENT_NAME, {
    distinct_id: state.runtimeId,
    $process_person_profile: false,
    event_id: globalThis.crypto.randomUUID(),
    telemetry_schema_version: 2,
    sdk_name: "@openuidev/lang-core",
    sdk_version: SDK_VERSION,
    api_surface: "parser.parse",
    runtime: runtime.name,
    runtime_version: runtime.version,
    environment,
    ci: ciInfo.isCI,
    ...ciInfo.id ? { ci_name: ciInfo.id } : {},
    sample_rate: PARSER_PARSE_SAMPLE_RATE,
    ...outcome,
    ...projectHash ? {
      project_hash_version: 2,
      project_hash: projectHash
    } : {}
  }, runtime);
}
function prepareParserParseTelemetry() {
  try {
    const runtime = detectRuntime();
    if (!runtime || typeof globalThis.fetch !== "function" || typeof globalThis.crypto?.randomUUID !== "function" || typeof globalThis.AbortSignal?.timeout !== "function") return;
    const env = runtime.env;
    if (!isRuntimeTelemetryEnabled(env)) return void 0;
    if (Math.random() >= PARSER_PARSE_SAMPLE_RATE) return void 0;
    return {
      state: getState(),
      runtime,
      environment: getEnvironment(env)
    };
  } catch {
    return;
  }
}
function captureParserParseResult(context, result) {
  if (!context) return;
  try {
    const outcome = summarizeParserParse(result);
    Promise.resolve().then(() => sendParserParseCapture(context, outcome)).catch(() => void 0);
  } catch {
  }
}
function captureParserParseException(context) {
  if (!context) return;
  try {
    Promise.resolve().then(() => sendParserParseCapture(context, { outcome: "threw" })).catch(() => void 0);
  } catch {
  }
}
function isElementNode(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const node = value;
  return node.type === "element" && typeof node.typeName === "string" && typeof node.props === "object" && node.props !== null && typeof node.partial === "boolean";
}
function isRuntimeExpr(node) {
  switch (node.k) {
    case "StateRef":
    case "RuntimeRef":
    case "BinOp":
    case "UnaryOp":
    case "Ternary":
    case "Member":
    case "Index":
    case "Assign":
      return true;
    default:
      return false;
  }
}
var AST_KINDS = /* @__PURE__ */ new Set([
  "Comp",
  "Ref",
  "StateRef",
  "RuntimeRef",
  "BinOp",
  "UnaryOp",
  "Ternary",
  "Member",
  "Index",
  "Assign",
  "Str",
  "Num",
  "Bool",
  "Null",
  "Arr",
  "Obj",
  "Ph"
]);
function isASTNode(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return AST_KINDS.has(value.k);
}
function walkAST(node, visit) {
  const walk = (current) => {
    visit(current);
    switch (current.k) {
      case "Comp":
        current.args.forEach(walk);
        Object.values(current.mappedProps ?? {}).forEach(walk);
        break;
      case "Arr":
        current.els.forEach(walk);
        break;
      case "Obj":
        current.entries.forEach(([, value]) => walk(value));
        break;
      case "BinOp":
        walk(current.left);
        walk(current.right);
        break;
      case "UnaryOp":
        walk(current.operand);
        break;
      case "Ternary":
        walk(current.cond);
        walk(current.then);
        walk(current.else);
        break;
      case "Member":
        walk(current.obj);
        break;
      case "Index":
        walk(current.obj);
        walk(current.index);
        break;
      case "Assign":
        walk(current.value);
        break;
    }
  };
  walk(node);
}
function toLiteralAST(value) {
  if (value === null || value === void 0) return { k: "Null" };
  if (typeof value === "string") return {
    k: "Str",
    v: value
  };
  if (typeof value === "number") return {
    k: "Num",
    v: value
  };
  if (typeof value === "boolean") return {
    k: "Bool",
    v: value
  };
  if (Array.isArray(value)) return {
    k: "Arr",
    els: value.map(toLiteralAST)
  };
  if (typeof value === "object") return {
    k: "Obj",
    entries: Object.entries(value).map(([k, v]) => [k, toLiteralAST(v)])
  };
  return { k: "Null" };
}
function literalValue(node) {
  switch (node.k) {
    case "Str":
    case "Num":
    case "Bool":
      return { v: node.v };
    case "Null":
      return { v: null };
    case "Arr": {
      const v = [];
      for (const e of node.els) {
        const lit = literalValue(e);
        if (!lit) return void 0;
        v.push(lit.v);
      }
      return { v };
    }
    case "Obj": {
      const v = {};
      for (const [k, e] of node.entries) {
        const lit = literalValue(e);
        if (!lit) return void 0;
        v[k] = lit.v;
      }
      return { v };
    }
    default:
      return;
  }
}
var SCALAR_TYPEOFS = [
  "string",
  "number",
  "boolean"
];
var NO_PROPS = {};
var NO_REQUIRED = [];
function jsType(value) {
  return Array.isArray(value) ? "array" : typeof value;
}
function refName(s) {
  return typeof s["$ref"] === "string" ? s["$ref"].split("/").pop() : void 0;
}
function isCompositeSchema(s) {
  return "$ref" in s || "anyOf" in s || "oneOf" in s || "allOf" in s;
}
function getScalarTypeInfo(s) {
  if (Array.isArray(s["enum"])) return { enumValues: s["enum"] };
  if ("const" in s) return { enumValues: [s["const"]] };
  switch (s["type"]) {
    case "string":
      return { expectedType: "string" };
    case "number":
    case "integer":
      return { expectedType: "number" };
    case "boolean":
      return { expectedType: "boolean" };
    default:
      return {};
  }
}
function getSchemaDefaultValue(property) {
  if (!property || typeof property !== "object" || Array.isArray(property)) return;
  return property.default;
}
function getTypeFromSchema(property) {
  if (!property || typeof property !== "object" || Array.isArray(property)) return;
  const p = property;
  const ref = refName(p);
  if (ref) return ref;
  const leaf = getScalarTypeInfo(p);
  if (leaf.enumValues) return leaf.enumValues.map((v) => JSON.stringify(v)).join("|");
  if (leaf.expectedType) return leaf.expectedType;
  return typeof p.type === "string" ? p.type : void 0;
}
function buildParamsSignature(component, params) {
  return `${component}(${params.map((p) => {
    const type = getTypeFromSchema(p.schema);
    const marked = p.required ? `${p.name}*` : p.name;
    return type ? `${marked}: ${type}` : marked;
  }).join(", ")})`;
}
function checkTypeMismatch(value, info) {
  const actual = typeof value;
  if (info.enumValues) {
    if (!SCALAR_TYPEOFS.includes(actual)) return null;
    if (info.enumValues.includes(value)) return null;
    return {
      expected: `one of [${info.enumValues.map((v) => JSON.stringify(v)).join(", ")}]`,
      actual: JSON.stringify(value)
    };
  }
  if (info.expectedType && info.expectedType !== actual) return {
    expected: info.expectedType,
    actual: jsType(value)
  };
  return null;
}
function validationMessage(component, path, issue) {
  switch (issue.code) {
    case "type-mismatch":
      return `field "${path}" expects ${issue.expected} but got ${issue.actual}`;
    case "missing-required":
      return `missing required field "${path}"${issue.signature ? ` \u2014 signature: ${issue.signature}` : ""}`;
    case "null-required":
      return `required field "${path}" cannot be null${issue.signature ? ` \u2014 signature: ${issue.signature}` : ""}`;
    case "unknown-component":
      return `Unknown component "${component}" \u2014 not found in catalog or builtins${issue.available?.length ? `. Available components: ${issue.available.join(", ")}` : ""}`;
    case "inline-reserved":
      return `${component}() must be declared as a top-level statement, not used inline as a value`;
    case "excess-args":
      return `${component} takes ${issue.declared} arg(s), got ${issue.got} (${issue.got - issue.declared} excess dropped)`;
    case "unknown-function":
      return `Unknown function "@${component}": not a built-in or action step. The call evaluates to null`;
    case "query-cycle":
      return `Queries ${issue.cycle.join(", ")} read each other's results, so none of them can run first. They do not run`;
    case "no-root":
      if (issue.reason === "not-component") return "root does not evaluate to a component";
      if (issue.reason === "fallback") return `No root statement. Rendering the first statement that calls the root component ${component}`;
      return component ? `No root statement, and no statement calls the root component ${component}` : "No root statement";
  }
}
function pushValidationIssue(ctx, component, path, issue) {
  ctx.errors.push({
    code: issue.code,
    component,
    path,
    message: validationMessage(component, path, issue),
    statementId: ctx.currentStatementId,
    ...issue.code === "no-root" && issue.reason === "fallback" && { severity: "warning" }
  });
}
var INVALID = /* @__PURE__ */ Symbol("invalid");
function resolveInvalidValue(required, defaultValue) {
  if (defaultValue !== void 0) return defaultValue;
  return required ? INVALID : void 0;
}
function validateElementPosition(element, s, component, path, ctx) {
  if (isCompositeSchema(s)) return false;
  if (typeof s["type"] === "string" || Array.isArray(s["enum"]) || "const" in s) {
    pushValidationIssue(ctx, component, path, {
      code: "type-mismatch",
      expected: typeof s["type"] === "string" ? s["type"] : "a literal value",
      actual: `component "${element.typeName}"`
    });
    return true;
  }
  return false;
}
function slotRefNames(s) {
  return (s["anyOf"] ?? s["oneOf"] ?? [s]).map(refName);
}
function isOnlyComponentSlot(s, ctx) {
  const names = slotRefNames(s);
  return names.length > 0 && names.every((n) => n !== void 0 && ctx.cat?.has(n));
}
function validateObjectValue(value, s, component, path, ctx) {
  if (typeof value !== "object" || Array.isArray(value)) {
    pushValidationIssue(ctx, component, path, {
      code: "type-mismatch",
      expected: "object",
      actual: jsType(value)
    });
    return INVALID;
  }
  const obj = value;
  let out;
  const props = s["properties"] && typeof s["properties"] === "object" ? s["properties"] : NO_PROPS;
  const required = Array.isArray(s["required"]) ? s["required"] : NO_REQUIRED;
  let invalid = false;
  if (!ctx.partial) for (const key of required) {
    const present = key in obj;
    if (!present || obj[key] == null) {
      const fallback = getSchemaDefaultValue(props[key]);
      if (fallback !== void 0) {
        (out ??= { ...obj })[key] = fallback;
        continue;
      }
      pushValidationIssue(ctx, component, `${path}/${key}`, { code: present ? "null-required" : "missing-required" });
      invalid = true;
    }
  }
  for (const key of Object.keys(props)) {
    if (!(key in obj)) continue;
    const sub = props[key];
    let next = validateSchemaValue(obj[key], sub, component, `${path}/${key}`, ctx);
    if (next === INVALID) {
      next = resolveInvalidValue(required.includes(key), getSchemaDefaultValue(sub));
      if (next === INVALID) {
        invalid = true;
        continue;
      }
    }
    if (next === obj[key]) continue;
    out ??= { ...obj };
    if (next === void 0) delete out[key];
    else out[key] = next;
  }
  return invalid ? INVALID : out ?? obj;
}
function validateArrayValue(value, s, component, path, ctx) {
  if (!Array.isArray(value)) {
    pushValidationIssue(ctx, component, path, {
      code: "type-mismatch",
      expected: "array",
      actual: jsType(value)
    });
    return INVALID;
  }
  const items = s["items"];
  if (!items || typeof items !== "object" || Array.isArray(items)) return value;
  let out;
  for (let i = 0; i < value.length; i++) {
    const next = validateSchemaValue(value[i], items, component, `${path}/${i}`, ctx);
    if (next !== value[i] && !out) out = value.slice(0, i);
    if (out && next !== INVALID) out.push(next);
  }
  return out ?? value;
}
function validateLeafValue(value, s, component, path, ctx) {
  const leaf = getScalarTypeInfo(s);
  if (leaf.expectedType == null && leaf.enumValues == null) return false;
  if (leaf.enumValues && ctx.partial) return false;
  const mismatch = checkTypeMismatch(value, leaf);
  if (mismatch) {
    pushValidationIssue(ctx, component, path, {
      code: "type-mismatch",
      ...mismatch
    });
    return true;
  }
  return false;
}
function validateSchemaValue(value, schema, component, path, ctx) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return value;
  const s = schema;
  if (value == null) return value;
  if (isASTNode(value)) return value;
  if (isElementNode(value)) return validateElementPosition(value, s, component, path, ctx) ? INVALID : value;
  if (isCompositeSchema(s)) {
    if (!isOnlyComponentSlot(s, ctx)) return value;
    pushValidationIssue(ctx, component, path, {
      code: "type-mismatch",
      expected: slotRefNames(s).join(" | "),
      actual: Array.isArray(value) ? "array" : typeof value === "object" ? "plain object" : typeof value
    });
    return INVALID;
  }
  const type = s["type"];
  if (type === "object") return validateObjectValue(value, s, component, path, ctx);
  if (type === "array") return validateArrayValue(value, s, component, path, ctx);
  return validateLeafValue(value, s, component, path, ctx) ? INVALID : value;
}
function containsDynamicValue(v) {
  if (v == null || typeof v !== "object") return false;
  if (isASTNode(v)) return true;
  if (Array.isArray(v)) return v.some(containsDynamicValue);
  if (isElementNode(v)) return v.hasDynamicProps ?? Object.values(v.props).some(containsDynamicValue);
  const obj = v;
  if (Array.isArray(obj.steps)) return true;
  return Object.values(obj).some(containsDynamicValue);
}
function withStatementId(el, id) {
  if (el.statementId === void 0 || el.statementId === id) {
    el.statementId = id;
    return el;
  }
  return {
    ...el,
    statementId: id
  };
}
function resolveRef(name, ctx, mode) {
  if (ctx.visited.has(name) || !ctx.syms.has(name)) {
    ctx.unres.push(name);
    return mode === "expr" ? {
      k: "Ph",
      n: name
    } : null;
  }
  const target = ctx.syms.get(name);
  ctx.unreached?.delete(name);
  if (target.k === "Comp" && isReservedCall(target.name)) return {
    k: "RuntimeRef",
    n: name,
    refType: target.name === RESERVED_CALLS.Mutation ? "mutation" : "query"
  };
  const key = `${mode}:${name}`;
  const memo = ctx.memo ??= /* @__PURE__ */ new Map();
  if (memo.has(key)) return memo.get(key);
  ctx.visited.add(name);
  try {
    return withStatement(ctx, name, () => {
      const unresBefore = ctx.unres.length;
      let value = mode === "value" ? materializeValue(target, ctx) : materializeExpr(target, ctx);
      if (mode === "value" && isElementNode(value)) value = withStatementId(value, name);
      if (ctx.unres.length === unresBefore) memo.set(key, value);
      return value;
    });
  } finally {
    ctx.visited.delete(name);
  }
}
function withStatement(ctx, id, fn) {
  const prev = ctx.currentStatementId;
  ctx.currentStatementId = id;
  try {
    return fn();
  } finally {
    ctx.currentStatementId = prev;
  }
}
function isRuntimeCall(name, ctx) {
  return getCallDefs(ctx.cat).has(name) || isReservedCall(name);
}
function nameArgs(args, params) {
  const named2 = {};
  for (let i = 0; i < params.length && i < args.length; i++) named2[params[i].name] = args[i];
  return named2;
}
function mapCallArgs(name, args, def, ctx) {
  const { params } = def;
  if (args.length > params.length) pushValidationIssue(ctx, name, "", {
    code: "excess-args",
    declared: params.length,
    got: args.length
  });
  const mapped = nameArgs(args, params);
  let invalid = false;
  const errorsBefore = ctx.errors.length;
  for (const p of params) {
    const arg = mapped[p.name];
    const lit = arg ? literalValue(arg) : { v: void 0 };
    if (!lit) continue;
    if (lit.v == null) {
      if (!p.required || p.defaultValue !== void 0) continue;
      pushValidationIssue(ctx, name, `/${p.name}`, {
        code: arg ? "null-required" : "missing-required",
        signature: buildParamsSignature(name, params)
      });
      invalid = true;
      continue;
    }
    let next = validateSchemaValue(lit.v, p.schema, name, `/${p.name}`, ctx);
    if (next === INVALID) next = resolveInvalidValue(p.required, p.defaultValue);
    if (next === INVALID) invalid = true;
    else if (next === void 0) delete mapped[p.name];
    else if (next !== lit.v) mapped[p.name] = toLiteralAST(next);
  }
  if (def.kind === "action" && ctx.errors.length > errorsBefore) invalid = true;
  return invalid ? null : mapped;
}
function materializeCall(node, ctx, materializeArg) {
  const args = node.args.map(materializeArg);
  const def = getCallDefs(ctx.cat).get(node.name);
  if (!def || def.lazy) return {
    ...node,
    args
  };
  const mappedProps = def.builtin ? nameArgs(args, def.params) : mapCallArgs(node.name, args, def, ctx);
  if (mappedProps) return {
    ...node,
    args,
    mappedProps
  };
  return def.kind === "action" ? {
    k: "Comp",
    name: "Action",
    args: [{
      k: "Arr",
      els: []
    }]
  } : { k: "Null" };
}
function materializeLazyBuiltin(node, ctx, scopedRefs) {
  const def = getCallDefs(ctx.cat).get(node.name);
  if (def?.kind !== "function" || !def.lazy || node.args.length < 3) return null;
  const varArg = node.args[1];
  const varName = varArg.k === "Ref" ? varArg.n : varArg.k === "Str" ? varArg.v : null;
  if (!varName) return null;
  const nextScopedRefs = new Set(scopedRefs);
  nextScopedRefs.add(varName);
  const recursedArgs = node.args.map((a, i) => i === 1 ? a : materializeExprInternal(a, ctx, nextScopedRefs));
  return {
    ...node,
    args: recursedArgs
  };
}
function materializeExprInternal(node, ctx, scopedRefs) {
  switch (node.k) {
    case "Ref":
      return scopedRefs.has(node.n) ? node : resolveRef(node.n, ctx, "expr");
    case "Ph":
      return node;
    case "Comp": {
      if (node.fn && !isRuntimeCall(node.name, ctx)) {
        pushValidationIssue(ctx, node.name, "", { code: "unknown-function" });
        return { k: "Null" };
      }
      const lazy = materializeLazyBuiltin(node, ctx, scopedRefs);
      if (lazy) return lazy;
      if (isRuntimeCall(node.name, ctx)) return materializeCall(node, ctx, (a) => materializeExprInternal(a, ctx, scopedRefs));
      const recursedArgs = node.args.map((a) => materializeExprInternal(a, ctx, scopedRefs));
      const def = ctx.cat?.get(node.name);
      if (def) {
        const mappedProps = {};
        for (let i = 0; i < def.params.length && i < recursedArgs.length; i++) mappedProps[def.params[i].name] = recursedArgs[i];
        return {
          ...node,
          args: recursedArgs,
          mappedProps
        };
      }
      pushValidationIssue(ctx, node.name, "", {
        code: "unknown-component",
        available: ctx.cat && [...ctx.cat.keys()]
      });
      return {
        ...node,
        args: recursedArgs
      };
    }
    case "Arr":
      return {
        ...node,
        els: node.els.map((e) => materializeExprInternal(e, ctx, scopedRefs))
      };
    case "Obj":
      return {
        ...node,
        entries: node.entries.map(([k, v]) => [k, materializeExprInternal(v, ctx, scopedRefs)])
      };
    case "BinOp":
      return {
        ...node,
        left: materializeExprInternal(node.left, ctx, scopedRefs),
        right: materializeExprInternal(node.right, ctx, scopedRefs)
      };
    case "UnaryOp":
      return {
        ...node,
        operand: materializeExprInternal(node.operand, ctx, scopedRefs)
      };
    case "Ternary":
      return {
        ...node,
        cond: materializeExprInternal(node.cond, ctx, scopedRefs),
        then: materializeExprInternal(node.then, ctx, scopedRefs),
        else: materializeExprInternal(node.else, ctx, scopedRefs)
      };
    case "Member":
      return {
        ...node,
        obj: materializeExprInternal(node.obj, ctx, scopedRefs)
      };
    case "Index":
      return {
        ...node,
        obj: materializeExprInternal(node.obj, ctx, scopedRefs),
        index: materializeExprInternal(node.index, ctx, scopedRefs)
      };
    case "Assign":
      return {
        ...node,
        value: materializeExprInternal(node.value, ctx, scopedRefs)
      };
    default:
      return node;
  }
}
function materializeExpr(node, ctx) {
  return materializeExprInternal(node, ctx, /* @__PURE__ */ new Set());
}
function materializeValue(node, ctx) {
  switch (node.k) {
    case "Ref":
      return resolveRef(node.n, ctx, "value");
    case "Str":
      return node.v;
    case "Num":
      return node.v;
    case "Bool":
      return node.v;
    case "Null":
      return null;
    case "Ph":
      return null;
    case "Arr": {
      const items = [];
      for (const e of node.els) {
        if (e.k === "Ph") continue;
        const value = materializeValue(e, ctx);
        if (value === null && (e.k === "Comp" || e.k === "Ref")) continue;
        items.push(value);
      }
      return items;
    }
    case "Obj": {
      const o = {};
      for (const [k, v] of node.entries) o[k] = materializeValue(v, ctx);
      return o;
    }
    case "Comp": {
      const { name, args } = node;
      if (node.fn && !isRuntimeCall(name, ctx)) {
        pushValidationIssue(ctx, name, "", { code: "unknown-function" });
        return null;
      }
      if (isReservedCall(name)) {
        pushValidationIssue(ctx, name, "", { code: "inline-reserved" });
        return null;
      }
      if (isRuntimeCall(name, ctx)) {
        const lazy = materializeLazyBuiltin(node, ctx, /* @__PURE__ */ new Set());
        if (lazy) return lazy;
        return materializeCall(node, ctx, (a) => materializeExpr(a, ctx));
      }
      const def = ctx.cat?.get(name);
      const props = {};
      if (def) {
        let dropComponent = false;
        for (let i = 0; i < def.params.length && i < args.length; i++) {
          const param = def.params[i];
          const value = materializeValue(args[i], ctx);
          props[param.name] = value;
          if (param.schema === void 0) continue;
          let next = validateSchemaValue(value, param.schema, name, `/${param.name}`, ctx);
          if (next === INVALID) {
            next = resolveInvalidValue(param.required, param.defaultValue);
            if (next === INVALID) dropComponent = true;
            else if (next === void 0) delete props[param.name];
          }
          if (next !== INVALID && next !== void 0) props[param.name] = next;
        }
        if (args.length > def.params.length) pushValidationIssue(ctx, name, "", {
          code: "excess-args",
          declared: def.params.length,
          got: args.length
        });
        const missingRequired = def.params.filter((p) => p.required && (!(p.name in props) || props[p.name] === null));
        if (missingRequired.length) {
          const stillInvalid = missingRequired.filter((p) => {
            if (p.defaultValue !== void 0) {
              props[p.name] = p.defaultValue;
              return false;
            }
            return true;
          });
          if (stillInvalid.length) {
            for (const p of stillInvalid) pushValidationIssue(ctx, name, `/${p.name}`, {
              code: p.name in props ? "null-required" : "missing-required",
              signature: buildParamsSignature(name, def.params)
            });
            return null;
          }
        }
        if (dropComponent) return null;
      } else {
        pushValidationIssue(ctx, name, "", {
          code: "unknown-component",
          available: ctx.cat && [...ctx.cat.keys()]
        });
        return null;
      }
      const hasDynamicProps = Object.values(props).some((v) => containsDynamicValue(v));
      return {
        type: "element",
        typeName: name,
        props,
        partial: ctx.partial,
        hasDynamicProps,
        ...node.componentId ? { componentId: node.componentId } : {}
      };
    }
    default:
      if (isRuntimeExpr(node)) return materializeExpr(node, ctx);
      return node;
  }
}
function evaluatePropCore(value, context, schemaCtx, reactiveSchema, callbacks) {
  const result = evaluatePropValue$1(value, context, schemaCtx, reactiveSchema, callbacks);
  return isActionPlan(result) ? ownSteps(result) : result;
}
function evaluatePropValue$1(value, context, schemaCtx, reactiveSchema, callbacks) {
  if (value == null) return value;
  if (typeof value !== "object") return value;
  if (isReactiveAssign(value)) return reactiveSchema && isReactiveSchema(reactiveSchema) ? value : context.getState(value.target) ?? null;
  if (isASTNode(value)) {
    if (value.k === "StateRef" && reactiveSchema && isReactiveSchema(reactiveSchema)) return {
      __reactive: "assign",
      target: value.n,
      expr: {
        k: "StateRef",
        n: "$value"
      }
    };
    const result = evaluate(value, context, schemaCtx);
    if (isElementNode(result)) return callbacks.recurseElement(result);
    if (Array.isArray(result)) return result.map((item) => isElementNode(item) ? callbacks.recurseElement(item) : item);
    if (isReactiveAssign(result) && !(reactiveSchema && isReactiveSchema(reactiveSchema))) return context.getState(result.target) ?? null;
    return result;
  }
  if (typeof value === "string" && reactiveSchema && isReactiveSchema(reactiveSchema)) return value;
  if (Array.isArray(value)) return value.map((v) => callbacks.recurse(v, reactiveSchema));
  if (isElementNode(value)) return callbacks.recurseElement(value);
  if (isActionPlan(value)) return value;
  const obj = value;
  let needsEval = false;
  for (const val of Object.values(obj)) if (typeof val === "object" && val !== null) {
    needsEval = true;
    break;
  }
  if (needsEval) {
    const result = {};
    for (const [k, v] of Object.entries(obj)) result[k] = callbacks.recurse(v, reactiveSchema);
    return result;
  }
  return value;
}
function isReactiveAssign(value) {
  return typeof value === "object" && value !== null && value.__reactive === "assign";
}
function evaluate(node, context, schemaCtx) {
  switch (node.k) {
    case "Str":
      return node.v;
    case "Num":
      return node.v;
    case "Bool":
      return node.v;
    case "Null":
      return null;
    case "Ph":
      return null;
    case "StateRef":
      return context.extraScope?.[node.n] ?? context.getState(node.n);
    case "Ref":
    case "RuntimeRef":
      return context.resolveRef(node.n);
    case "Arr":
      return node.els.map((el) => evaluate(el, context));
    case "Obj":
      return Object.fromEntries(node.entries.map(([k, v]) => [k, evaluate(v, context)]));
    case "Comp": {
      const builtin = BUILTINS[node.name];
      if (builtin) {
        if (builtin.lazy) return evaluateLazyBuiltin(node.name, node.args, context, schemaCtx);
        return builtin.fn(evaluateArgs(node, context));
      }
      if (isStep(node.name)) return evaluateActionCall(node, context);
      const fns = context.functions;
      if (fns && Object.prototype.hasOwnProperty.call(fns, node.name)) return callFunction(node.name, fns[node.name], node, context);
      const acts = context.actions;
      if (acts && Object.prototype.hasOwnProperty.call(acts, node.name)) {
        const def = acts[node.name];
        const args = callArgs(node, context, def.params);
        if (missesRequired(args, def.params)) return { steps: [] };
        const params = checkValue(args, def.params, node.name, "", context, true);
        if (params === INVALID) return { steps: [] };
        const step = {
          type: "custom_action",
          name: node.name,
          params
        };
        customSteps.add(step);
        return { steps: [step] };
      }
      if (node.mappedProps) {
        const def = schemaCtx?.library.components[node.name];
        const props = {};
        for (const [key, val] of Object.entries(node.mappedProps)) {
          const propSchema = def?.props?.shape?.[key];
          if (val.k === "StateRef" && propSchema && isReactiveSchema(propSchema)) props[key] = {
            __reactive: "assign",
            target: val.n,
            expr: {
              k: "StateRef",
              n: "$value"
            }
          };
          else if (val.k === "StateRef") props[key] = schemaCtx ? context.getState(val.n) : val;
          else props[key] = evaluate(val, context, schemaCtx);
        }
        const result = {
          type: "element",
          typeName: node.name,
          props,
          partial: false,
          hasDynamicProps: true,
          ...node.componentId ? { componentId: node.componentId } : {}
        };
        if (schemaCtx) {
          for (const [key, val] of Object.entries(props)) if (isElementNode(val)) props[key] = evaluateElementInline(val, context, schemaCtx);
          else if (Array.isArray(val)) props[key] = val.map((item) => isElementNode(item) ? evaluateElementInline(item, context, schemaCtx) : item);
        }
        return result;
      }
      console.warn(`[openui] Unexpected unmapped Comp node: ${node.name}`);
      return null;
    }
    case "BinOp": {
      if (node.op === "&&") {
        const left2 = evaluate(node.left, context);
        return left2 ? evaluate(node.right, context) : left2;
      }
      if (node.op === "||") {
        const left2 = evaluate(node.left, context);
        return left2 ? left2 : evaluate(node.right, context);
      }
      const left = evaluate(node.left, context);
      const right = evaluate(node.right, context);
      switch (node.op) {
        case "+":
          if (typeof left === "string" || typeof right === "string") return String(left ?? "") + String(right ?? "");
          return toNumber(left) + toNumber(right);
        case "-":
          return toNumber(left) - toNumber(right);
        case "*":
          return toNumber(left) * toNumber(right);
        case "/":
          return toNumber(right) === 0 ? 0 : toNumber(left) / toNumber(right);
        case "%":
          return toNumber(right) === 0 ? 0 : toNumber(left) % toNumber(right);
        case "==":
          return left == right;
        case "!=":
          return left != right;
        case ">":
          return toNumber(left) > toNumber(right);
        case "<":
          return toNumber(left) < toNumber(right);
        case ">=":
          return toNumber(left) >= toNumber(right);
        case "<=":
          return toNumber(left) <= toNumber(right);
        default:
          return null;
      }
    }
    case "UnaryOp":
      if (node.op === "!") return !evaluate(node.operand, context);
      if (node.op === "-") return -toNumber(evaluate(node.operand, context));
      return null;
    case "Ternary":
      return evaluate(node.cond, context) ? evaluate(node.then, context) : evaluate(node.else, context);
    case "Member": {
      const obj = evaluate(node.obj, context);
      if (obj == null) return null;
      if (Array.isArray(obj)) {
        if (node.field === "length") return obj.length;
        return obj.map((item) => item?.[node.field] ?? null);
      }
      return obj[node.field];
    }
    case "Index": {
      const obj = evaluate(node.obj, context);
      const idx = evaluate(node.index, context);
      if (obj == null || idx == null) return null;
      if (Array.isArray(obj)) return obj[toNumber(idx)];
      return obj[String(idx)];
    }
    case "Assign":
      return {
        __reactive: "assign",
        target: node.target,
        expr: node.value
      };
  }
}
function evaluateElementInline(el, context, schemaCtx) {
  if (el.hasDynamicProps === false) return el;
  const def = schemaCtx.library.components[el.typeName];
  const evaluated = {};
  for (const [key, value] of Object.entries(el.props)) {
    const propSchema = def?.props?.shape?.[key];
    evaluated[key] = evaluatePropInline(value, context, schemaCtx, propSchema);
  }
  return {
    ...el,
    props: evaluated
  };
}
function evaluatePropInline(value, context, schemaCtx, reactiveSchema) {
  return evaluatePropCore(value, context, schemaCtx, reactiveSchema, {
    recurseElement: (el) => evaluateElementInline(el, context, schemaCtx),
    recurse: (v, rs) => evaluatePropInline(v, context, schemaCtx, rs)
  });
}
function evaluateArgs(node, context, params = BUILTIN_CALLS.get(node.name)?.params ?? []) {
  const named2 = node.mappedProps ?? nameArgs(node.args, params);
  const args = {};
  for (const key in named2) args[key] = evaluate(named2[key], context);
  return args;
}
function callArgs(node, context, params) {
  const args = evaluateArgs(node, context, Object.keys(params.properties ?? {}).map((name) => ({
    name,
    required: false
  })));
  for (const key in args) if (args[key] === null && !params.required?.includes(key)) delete args[key];
  return args;
}
function checkValue(value, schema, name, path, context, strict = false) {
  const ctx = {
    errors: [],
    partial: false
  };
  const checked = validateSchemaValue(value, schema, name, path, ctx);
  for (const e of ctx.errors) context.reportError?.(`@${name}: ${e.message}`);
  return strict && ctx.errors.length > 0 ? INVALID : checked;
}
function missesRequired(args, params) {
  return !!params.required?.some((key) => args[key] == null && getSchemaDefaultValue(params.properties?.[key]) === void 0);
}
function callFunction(name, def, node, context) {
  const raw = callArgs(node, context, def.params);
  if (missesRequired(raw, def.params)) return null;
  const args = checkValue(raw, def.params, name, "", context);
  if (args === INVALID) return null;
  let result;
  try {
    result = def.fn(args);
  } catch (e) {
    context.reportError?.(`@${name} threw: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
  if (!def.returns) return result;
  const checked = checkValue(result, def.returns, name, "/returns", context);
  return checked === INVALID ? null : checked ?? null;
}
function isActionPlan(value) {
  return typeof value === "object" && value !== null && Array.isArray(value.steps);
}
function flattenPlans(values) {
  return ownSteps({ steps: values.flatMap((v) => {
    if (isActionPlan(v)) return v.steps;
    return v != null && typeof v === "object" && "type" in v ? [v] : [];
  }) });
}
var customSteps = /* @__PURE__ */ new WeakSet();
function ownSteps(plan) {
  const own = (s) => s?.type !== "custom_action" || customSteps.has(s);
  return plan.steps.every(own) ? plan : {
    ...plan,
    steps: plan.steps.filter(own)
  };
}
function evaluateActionCall(node, context) {
  const { name, args } = node;
  if (name === "Action") {
    const list = args.length > 0 ? evaluate(args[0], context) : [];
    return flattenPlans(Array.isArray(list) ? list : []);
  }
  const def = BUILTIN_STEPS[name];
  const step = def.step ? def.step(evaluateArgs(node, context)) : evaluateLazyStep(name, args);
  return { steps: step ? [step] : [] };
}
function evaluateLazyStep(name, args) {
  switch (name) {
    case "Run": {
      const refNode = args[0];
      if (refNode?.k !== "RuntimeRef") return null;
      return {
        type: ACTION_STEPS.Run,
        statementId: refNode.n,
        refType: refNode.refType
      };
    }
    case "Set":
      if (args.length < 2 || args[0].k !== "StateRef") return null;
      return {
        type: ACTION_STEPS.Set,
        target: args[0].n,
        valueAST: args[1]
      };
    case "Reset": {
      const targets = args.filter((a) => a.k === "StateRef").map((a) => a.n);
      if (targets.length === 0) return null;
      return {
        type: ACTION_STEPS.Reset,
        targets
      };
    }
    default:
      return null;
  }
}
function substituteRef(node, varName, value) {
  switch (node.k) {
    case "Ref":
      return node.n === varName ? toLiteralAST(value) : node;
    case "Member":
      if (isASTNode(node.obj)) {
        const subObj = substituteRef(node.obj, varName, value);
        if (subObj.k === "Obj") {
          const entry = subObj.entries.find(([k]) => k === node.field);
          if (entry) return entry[1];
        }
        return {
          ...node,
          obj: subObj
        };
      }
      return node;
    case "Index":
      return {
        ...node,
        obj: isASTNode(node.obj) ? substituteRef(node.obj, varName, value) : node.obj,
        index: isASTNode(node.index) ? substituteRef(node.index, varName, value) : node.index
      };
    case "BinOp":
      return {
        ...node,
        left: substituteRef(node.left, varName, value),
        right: substituteRef(node.right, varName, value)
      };
    case "UnaryOp":
      return {
        ...node,
        operand: substituteRef(node.operand, varName, value)
      };
    case "Ternary":
      return {
        ...node,
        cond: substituteRef(node.cond, varName, value),
        then: substituteRef(node.then, varName, value),
        else: substituteRef(node.else, varName, value)
      };
    case "Arr":
      return {
        ...node,
        els: node.els.map((e) => substituteRef(e, varName, value))
      };
    case "Obj":
      return {
        ...node,
        entries: node.entries.map(([k, v]) => [k, substituteRef(v, varName, value)])
      };
    case "Comp": {
      const sub = (a) => substituteRef(a, varName, value);
      const result = {
        ...node,
        args: node.args.map(sub)
      };
      if (node.mappedProps) result.mappedProps = mapValues(node.mappedProps, sub);
      return result;
    }
    case "Assign":
      return {
        ...node,
        value: substituteRef(node.value, varName, value)
      };
    default:
      return node;
  }
}
function mapValues(record, fn) {
  const out = {};
  for (const key in record) out[key] = fn(record[key]);
  return out;
}
function evaluateLazyBuiltin(name, args, context, schemaCtx) {
  if (name === "Each") {
    if (args.length < 3) return [];
    const arr = evaluate(args[0], context);
    if (!Array.isArray(arr)) return [];
    const varName = args[1].k === "Ref" ? args[1].n : args[1].k === "Str" ? args[1].v : null;
    if (!varName) return [];
    const template = args[2];
    return arr.map((item, _idx) => {
      const substituted = substituteRef(template, varName, item);
      const childCtx = {
        ...context,
        resolveRef: (refName2) => {
          if (refName2 === varName) return item;
          return context.resolveRef(refName2);
        }
      };
      const result = evaluate(substituted, childCtx, schemaCtx);
      if (schemaCtx && isElementNode(result)) return evaluateElementInline(result, childCtx, schemaCtx);
      return result;
    });
  }
  return null;
}
var PREC_TERNARY = 1;
var PREC_OR = 2;
var PREC_AND = 3;
var PREC_EQ = 4;
var PREC_CMP = 5;
var PREC_ADD = 6;
var PREC_MUL = 7;
var PREC_UNARY = 8;
var PREC_MEMBER = 9;
function parseExpression(tokens) {
  let pos = 0;
  const cur = () => tokens[pos] ?? { t: 13 };
  const adv = () => {
    const tok = cur();
    pos++;
    return tok;
  };
  const eat = (kind) => {
    if (cur().t === kind) pos++;
  };
  function getInfixPrec(tok) {
    switch (tok.t) {
      case 34:
        return PREC_TERNARY;
      case 32:
        return PREC_OR;
      case 31:
        return PREC_AND;
      case 25:
      case 26:
        return PREC_EQ;
      case 27:
      case 28:
      case 29:
      case 30:
        return PREC_CMP;
      case 20:
      case 21:
        return PREC_ADD;
      case 22:
      case 23:
      case 24:
        return PREC_MUL;
      case 19:
      case 3:
        return PREC_MEMBER;
      default:
        return 0;
    }
  }
  function parseExpr(minPrec = 0) {
    let left = parsePrefix();
    while (getInfixPrec(cur()) > minPrec) left = parseInfix(left);
    return left;
  }
  function parsePrefix() {
    const tok = cur();
    if (tok.t === 14) {
      adv();
      return {
        k: "Str",
        v: tok.v
      };
    }
    if (tok.t === 15) {
      adv();
      return {
        k: "Num",
        v: tok.v
      };
    }
    if (tok.t === 10) {
      adv();
      return {
        k: "Bool",
        v: true
      };
    }
    if (tok.t === 11) {
      adv();
      return {
        k: "Bool",
        v: false
      };
    }
    if (tok.t === 12) {
      adv();
      return { k: "Null" };
    }
    if (tok.t === 3) return parseArr();
    if (tok.t === 5) return parseObj();
    if (tok.t === 18) {
      const name = tok.v;
      adv();
      if (cur().t === 9) {
        adv();
        return {
          k: "Assign",
          target: name,
          value: parseExpr(0)
        };
      }
      return {
        k: "StateRef",
        n: name
      };
    }
    if (tok.t === 17) {
      const name = tok.v;
      if (tokens[pos + 1]?.t === 1 && (!isBuiltin(name) || name === "Action")) return parseComp();
      adv();
      return {
        k: "Ref",
        n: name
      };
    }
    if (tok.t === 35) {
      if (tokens[pos + 1]?.t === 1) {
        const call = parseComp();
        if (call.k === "Comp" && !isBuiltin(call.name)) call.fn = true;
        return call;
      }
      adv();
      return {
        k: "Ref",
        n: tok.v
      };
    }
    if (tok.t === 16) {
      adv();
      return {
        k: "Ref",
        n: tok.v
      };
    }
    if (tok.t === 33) {
      adv();
      return {
        k: "UnaryOp",
        op: "!",
        operand: parseExpr(PREC_UNARY)
      };
    }
    if (tok.t === 21) {
      adv();
      return {
        k: "UnaryOp",
        op: "-",
        operand: parseExpr(PREC_UNARY)
      };
    }
    if (tok.t === 1) {
      adv();
      const inner = parseExpr(0);
      eat(2);
      return inner;
    }
    adv();
    return { k: "Null" };
  }
  function parseInfix(left) {
    const tok = cur();
    if (tok.t === 20) {
      adv();
      return {
        k: "BinOp",
        op: "+",
        left,
        right: parseExpr(PREC_ADD)
      };
    }
    if (tok.t === 21) {
      adv();
      return {
        k: "BinOp",
        op: "-",
        left,
        right: parseExpr(PREC_ADD)
      };
    }
    if (tok.t === 22) {
      adv();
      return {
        k: "BinOp",
        op: "*",
        left,
        right: parseExpr(PREC_MUL)
      };
    }
    if (tok.t === 23) {
      adv();
      return {
        k: "BinOp",
        op: "/",
        left,
        right: parseExpr(PREC_MUL)
      };
    }
    if (tok.t === 24) {
      adv();
      return {
        k: "BinOp",
        op: "%",
        left,
        right: parseExpr(PREC_MUL)
      };
    }
    if (tok.t === 25) {
      adv();
      return {
        k: "BinOp",
        op: "==",
        left,
        right: parseExpr(PREC_EQ)
      };
    }
    if (tok.t === 26) {
      adv();
      return {
        k: "BinOp",
        op: "!=",
        left,
        right: parseExpr(PREC_EQ)
      };
    }
    if (tok.t === 27) {
      adv();
      return {
        k: "BinOp",
        op: ">",
        left,
        right: parseExpr(PREC_CMP)
      };
    }
    if (tok.t === 28) {
      adv();
      return {
        k: "BinOp",
        op: "<",
        left,
        right: parseExpr(PREC_CMP)
      };
    }
    if (tok.t === 29) {
      adv();
      return {
        k: "BinOp",
        op: ">=",
        left,
        right: parseExpr(PREC_CMP)
      };
    }
    if (tok.t === 30) {
      adv();
      return {
        k: "BinOp",
        op: "<=",
        left,
        right: parseExpr(PREC_CMP)
      };
    }
    if (tok.t === 31) {
      adv();
      return {
        k: "BinOp",
        op: "&&",
        left,
        right: parseExpr(PREC_AND)
      };
    }
    if (tok.t === 32) {
      adv();
      return {
        k: "BinOp",
        op: "||",
        left,
        right: parseExpr(PREC_OR)
      };
    }
    if (tok.t === 34) {
      adv();
      const then = parseExpr(0);
      eat(8);
      return {
        k: "Ternary",
        cond: left,
        then,
        else: parseExpr(0)
      };
    }
    if (tok.t === 19) {
      adv();
      const fieldTok = cur();
      return {
        k: "Member",
        obj: left,
        field: fieldTok.t === 16 || fieldTok.t === 17 || fieldTok.t === 14 || fieldTok.t === 15 ? (adv(), String(fieldTok.v)) : fieldTok.t === 18 ? (adv(), fieldTok.v.replace(/^\$/, "")) : (adv(), "?")
      };
    }
    if (tok.t === 3) {
      adv();
      const index = parseExpr(0);
      eat(4);
      return {
        k: "Index",
        obj: left,
        index
      };
    }
    return left;
  }
  function parseComp() {
    const name = cur().v;
    adv();
    eat(1);
    const args = [];
    while (cur().t !== 2 && cur().t !== 13) {
      args.push(parseExpr(0));
      if (cur().t === 7) adv();
    }
    eat(2);
    return {
      k: "Comp",
      name,
      args
    };
  }
  function parseArr() {
    adv();
    const els = [];
    while (cur().t !== 4 && cur().t !== 13) {
      els.push(parseExpr(0));
      if (cur().t === 7) adv();
    }
    eat(4);
    return {
      k: "Arr",
      els
    };
  }
  function parseObj() {
    adv();
    const entries = [];
    while (cur().t !== 6 && cur().t !== 13) {
      const kt = cur();
      const key = kt.t === 16 || kt.t === 14 || kt.t === 17 || kt.t === 15 ? (adv(), String(kt.v)) : kt.t === 18 ? (adv(), kt.v.replace(/^\$/, "")) : (adv(), "?");
      eat(8);
      entries.push([key, parseExpr(0)]);
      if (cur().t === 7) adv();
    }
    eat(6);
    return {
      k: "Obj",
      entries
    };
  }
  return parseExpr(0);
}
function tokenize(src) {
  const tokens = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    while (i < n && (src[i] === " " || src[i] === "	" || src[i] === "\r")) i++;
    if (i >= n) break;
    const c = src[i];
    if (c === "\n") {
      tokens.push({
        t: 0,
        start: i
      });
      i++;
      continue;
    }
    if (c === "(") {
      tokens.push({ t: 1 });
      i++;
      continue;
    }
    if (c === ")") {
      tokens.push({ t: 2 });
      i++;
      continue;
    }
    if (c === "[") {
      tokens.push({ t: 3 });
      i++;
      continue;
    }
    if (c === "]") {
      tokens.push({ t: 4 });
      i++;
      continue;
    }
    if (c === "{") {
      tokens.push({ t: 5 });
      i++;
      continue;
    }
    if (c === "}") {
      tokens.push({ t: 6 });
      i++;
      continue;
    }
    if (c === ",") {
      tokens.push({ t: 7 });
      i++;
      continue;
    }
    if (c === ":") {
      tokens.push({ t: 8 });
      i++;
      continue;
    }
    if (c === "=") {
      if (i + 1 < n && src[i + 1] === "=") {
        tokens.push({ t: 25 });
        i += 2;
      } else {
        tokens.push({ t: 9 });
        i++;
      }
      continue;
    }
    if (c === "!") {
      if (i + 1 < n && src[i + 1] === "=") {
        tokens.push({ t: 26 });
        i += 2;
      } else {
        tokens.push({ t: 33 });
        i++;
      }
      continue;
    }
    if (c === ">") {
      if (i + 1 < n && src[i + 1] === "=") {
        tokens.push({ t: 29 });
        i += 2;
      } else {
        tokens.push({ t: 27 });
        i++;
      }
      continue;
    }
    if (c === "<") {
      if (i + 1 < n && src[i + 1] === "=") {
        tokens.push({ t: 30 });
        i += 2;
      } else {
        tokens.push({ t: 28 });
        i++;
      }
      continue;
    }
    if (c === "&") {
      if (i + 1 < n && src[i + 1] === "&") {
        tokens.push({ t: 31 });
        i += 2;
      } else {
        tokens.push({ t: 31 });
        i++;
      }
      continue;
    }
    if (c === "|") {
      if (i + 1 < n && src[i + 1] === "|") {
        tokens.push({ t: 32 });
        i += 2;
      } else {
        tokens.push({ t: 32 });
        i++;
      }
      continue;
    }
    if (c === ".") {
      tokens.push({ t: 19 });
      i++;
      continue;
    }
    if (c === "?") {
      tokens.push({ t: 34 });
      i++;
      continue;
    }
    if (c === "+") {
      tokens.push({ t: 20 });
      i++;
      continue;
    }
    if (c === "*") {
      tokens.push({ t: 22 });
      i++;
      continue;
    }
    if (c === "#" || c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/") {
      tokens.push({ t: 23 });
      i++;
      continue;
    }
    if (c === "%") {
      tokens.push({ t: 24 });
      i++;
      continue;
    }
    if (c === '"') {
      const start = i;
      i++;
      let isClosed = false;
      while (i < n) if (src[i] === "\\") i += 2;
      else if (src[i] === '"') {
        i++;
        isClosed = true;
        break;
      } else i++;
      const rawString = src.slice(start, i);
      try {
        const validJsonString = isClosed ? rawString : rawString + '"';
        tokens.push({
          t: 14,
          v: JSON.parse(validJsonString)
        });
      } catch {
        const stripped = rawString.replace(/^"|"$/g, "");
        tokens.push({
          t: 14,
          v: stripped
        });
      }
      continue;
    }
    if (c === "'") {
      i++;
      let result = "";
      while (i < n) if (src[i] === "\\") {
        i++;
        if (i < n) {
          const esc = src[i];
          if (esc === "'") result += "'";
          else if (esc === "\\") result += "\\";
          else if (esc === "n") result += "\n";
          else if (esc === "t") result += "	";
          else result += esc;
          i++;
        }
      } else if (src[i] === "'") {
        i++;
        break;
      } else {
        result += src[i];
        i++;
      }
      tokens.push({
        t: 14,
        v: result
      });
      continue;
    }
    if (c === "-") {
      const prev = tokens.length > 0 ? tokens[tokens.length - 1] : null;
      if (!(prev != null && (prev.t === 15 || prev.t === 14 || prev.t === 16 || prev.t === 17 || prev.t === 2 || prev.t === 4 || prev.t === 10 || prev.t === 11 || prev.t === 12 || prev.t === 18 || prev.t === 35)) && i + 1 < n && src[i + 1] >= "0" && src[i + 1] <= "9") {
      } else {
        tokens.push({ t: 21 });
        i++;
        continue;
      }
    }
    const isDigit = c >= "0" && c <= "9";
    const isNegDigit = c === "-" && i + 1 < n && src[i + 1] >= "0" && src[i + 1] <= "9";
    if (isDigit || isNegDigit) {
      const start = i;
      if (src[i] === "-") i++;
      while (i < n && src[i] >= "0" && src[i] <= "9") i++;
      if (i < n && src[i] === "." && i + 1 < n && src[i + 1] >= "0" && src[i + 1] <= "9") {
        i++;
        while (i < n && src[i] >= "0" && src[i] <= "9") i++;
      }
      if (i < n && (src[i] === "e" || src[i] === "E")) {
        i++;
        if (i < n && (src[i] === "+" || src[i] === "-")) i++;
        while (i < n && src[i] >= "0" && src[i] <= "9") i++;
      }
      tokens.push({
        t: 15,
        v: +src.slice(start, i)
      });
      continue;
    }
    if (c === "$" && i + 1 < n && (src[i + 1] >= "a" && src[i + 1] <= "z" || src[i + 1] >= "A" && src[i + 1] <= "Z" || src[i + 1] === "_")) {
      const start = i;
      i++;
      while (i < n && (src[i] >= "a" && src[i] <= "z" || src[i] >= "A" && src[i] <= "Z" || src[i] >= "0" && src[i] <= "9" || src[i] === "_")) i++;
      tokens.push({
        t: 18,
        v: src.slice(start, i),
        start
      });
      continue;
    }
    if (c >= "a" && c <= "z" || c >= "A" && c <= "Z" || c === "_") {
      const start = i;
      while (i < n && (src[i] >= "a" && src[i] <= "z" || src[i] >= "A" && src[i] <= "Z" || src[i] >= "0" && src[i] <= "9" || src[i] === "_")) i++;
      const word = src.slice(start, i);
      if (word === "true") {
        tokens.push({ t: 10 });
        continue;
      }
      if (word === "false") {
        tokens.push({ t: 11 });
        continue;
      }
      if (word === "null") {
        tokens.push({ t: 12 });
        continue;
      }
      const kind = c >= "A" && c <= "Z" ? 17 : 16;
      tokens.push({
        t: kind,
        v: word,
        start
      });
      continue;
    }
    if (c === "@" && i + 1 < n && (src[i + 1] >= "a" && src[i + 1] <= "z" || src[i + 1] >= "A" && src[i + 1] <= "Z" || src[i + 1] === "_")) {
      i++;
      const start = i;
      while (i < n && (src[i] >= "a" && src[i] <= "z" || src[i] >= "A" && src[i] <= "Z" || src[i] >= "0" && src[i] <= "9" || src[i] === "_")) i++;
      tokens.push({
        t: 35,
        v: src.slice(start, i)
      });
      continue;
    }
    i++;
  }
  tokens.push({
    t: 13,
    start: n
  });
  return tokens;
}
function autoClose(input) {
  const stack = [];
  let inStr = false;
  let esc = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (c === "\\" && inStr) {
      esc = true;
      continue;
    }
    if (inStr) {
      if (c === inStr) inStr = false;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === "(" || c === "[" || c === "{") stack.push(c);
    else if (c === ")" && stack[stack.length - 1] === "(") stack.pop();
    else if (c === "]" && stack[stack.length - 1] === "[") stack.pop();
    else if (c === "}" && stack[stack.length - 1] === "{") stack.pop();
  }
  if (!(!!inStr || stack.length > 0)) return {
    text: input,
    wasIncomplete: false
  };
  let out = input;
  if (inStr) {
    if (esc) out += "\\";
    out += inStr;
  }
  for (let j = stack.length - 1; j >= 0; j--) out += stack[j] === "(" ? ")" : stack[j] === "[" ? "]" : "}";
  return {
    text: out,
    wasIncomplete: true
  };
}
function split(tokens) {
  const stmts = [];
  let pos = 0;
  while (pos < tokens.length) {
    while (pos < tokens.length && tokens[pos].t === 0) pos++;
    if (pos >= tokens.length || tokens[pos].t === 13) break;
    const tok = tokens[pos];
    if (tok.t !== 16 && tok.t !== 17 && tok.t !== 18) {
      while (pos < tokens.length && tokens[pos].t !== 0 && tokens[pos].t !== 13) pos++;
      continue;
    }
    const id = tok.v;
    const idTokenType = tok.t;
    pos++;
    if (pos >= tokens.length || tokens[pos].t !== 9) {
      while (pos < tokens.length && tokens[pos].t !== 0 && tokens[pos].t !== 13) pos++;
      continue;
    }
    pos++;
    const expr = [];
    let depth = 0;
    let ternaryDepth = 0;
    while (pos < tokens.length && tokens[pos].t !== 13) {
      const tt = tokens[pos].t;
      if (tt === 0 && depth <= 0 && ternaryDepth <= 0) {
        let peek = pos + 1;
        while (peek < tokens.length && tokens[peek].t === 0) peek++;
        const nextT = peek < tokens.length ? tokens[peek].t : 13;
        if (nextT === 34 || nextT === 8 && ternaryDepth > 0) {
          pos++;
          continue;
        }
        break;
      }
      if (tt === 0) {
        pos++;
        continue;
      }
      if (tt === 1 || tt === 3 || tt === 5) depth++;
      else if ((tt === 2 || tt === 4 || tt === 6) && depth > 0) depth--;
      else if (tt === 34 && depth === 0) ternaryDepth++;
      else if (tt === 8 && depth === 0 && ternaryDepth > 0) ternaryDepth--;
      expr.push(tokens[pos++]);
    }
    if (expr.length) stmts.push({
      id,
      idTokenType,
      tokens: expr,
      start: tok.start,
      end: tokens[pos]?.start
    });
  }
  return stmts;
}
function emptyResult(incomplete = true) {
  return {
    root: null,
    meta: {
      incomplete,
      unresolved: [],
      orphaned: [],
      statementCount: 0,
      errors: []
    },
    stateDeclarations: {},
    queryStatements: [],
    mutationStatements: []
  };
}
function collectQueryDeps(node) {
  if (!isASTNode(node)) return [];
  const refs = /* @__PURE__ */ new Set();
  walkAST(node, (current) => {
    if (current.k === "StateRef") refs.add(current.n);
  });
  return [...refs];
}
function collectQueryReads(nodes) {
  const reads = /* @__PURE__ */ new Set();
  for (const node of nodes) {
    if (!node) continue;
    walkAST(node, (current) => {
      if (current.k === "RuntimeRef" && current.refType === "query") reads.add(current.n);
    });
  }
  return [...reads];
}
function findQueryCycles(queries) {
  const order = new Map(queries.map((q, i) => [q.statementId, i]));
  const reads = new Map(queries.map((q) => [q.statementId, q.waitFor ?? []]));
  const done = /* @__PURE__ */ new Set();
  const path = [];
  const cycles = [];
  const visit = (id) => {
    path.push(id);
    for (const dep of reads.get(id)) {
      const at = path.indexOf(dep);
      if (at >= 0) cycles.push(path.slice(at).sort((a, b) => order.get(a) - order.get(b)));
      else if (reads.has(dep) && !done.has(dep)) visit(dep);
    }
    path.pop();
    done.add(id);
  };
  for (const q of queries) if (!done.has(q.statementId)) visit(q.statementId);
  return cycles;
}
function stateDefault(value, declared) {
  if (isASTNode(value)) return onlyBuiltinFunctions(value) ? evaluate(value, {
    getState: (name) => declared[name] ?? null,
    resolveRef: () => null
  }) : null;
  if (Array.isArray(value)) return value.map((item) => stateDefault(item, declared));
  if (value && typeof value === "object" && !isElementNode(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, stateDefault(v, declared)]));
  return value;
}
function onlyBuiltinFunctions(node) {
  let ok = true;
  walkAST(node, (current) => {
    if (current.k === "Comp" && BUILTIN_CALLS.get(current.name)?.kind !== "function") ok = false;
  });
  return ok;
}
function classifyStatement(raw, expr) {
  if (expr.k === "Comp" && expr.name === RESERVED_CALLS.Query) return {
    kind: "query",
    id: raw.id,
    call: {
      callee: RESERVED_CALLS.Query,
      args: expr.args
    },
    expr
  };
  if (expr.k === "Comp" && expr.name === RESERVED_CALLS.Mutation) return {
    kind: "mutation",
    id: raw.id,
    call: {
      callee: RESERVED_CALLS.Mutation,
      args: expr.args
    },
    expr
  };
  if (raw.idTokenType === 18) return {
    kind: "state",
    id: raw.id,
    init: expr
  };
  return {
    kind: "value",
    id: raw.id,
    expr
  };
}
function extractStatements(stmts, ctx, partialRef) {
  const stateDeclarations = {};
  const queryStatements = [];
  const mutationStatements = [];
  for (const stmt of stmts) switch (stmt.kind) {
    case "state":
      stateDeclarations[stmt.id] = stateDefault(materializeValue(stmt.init, ctx), stateDeclarations);
      break;
    case "query": {
      const args = withStatement(ctx, stmt.id, () => stmt.call.args.map((arg) => materializeExpr(arg, ctx)));
      const deps = collectQueryDeps(args[1]);
      const waitFor = collectQueryReads([args[0], args[1]]);
      queryStatements.push({
        statementId: stmt.id,
        toolAST: args[0] ?? null,
        argsAST: args[1] ?? null,
        defaultsAST: args[2] ?? null,
        refreshAST: args[3] ?? null,
        deps: deps.length > 0 ? deps : void 0,
        waitFor: waitFor.length > 0 ? waitFor : void 0,
        complete: true
      });
      break;
    }
    case "mutation": {
      const args = withStatement(ctx, stmt.id, () => stmt.call.args.map((arg) => materializeExpr(arg, ctx)));
      mutationStatements.push({
        statementId: stmt.id,
        toolAST: args[0] ?? null,
        argsAST: args[1] ?? null
      });
      break;
    }
  }
  for (const cycle of findQueryCycles(queryStatements)) withStatement(ctx, cycle[0], () => pushValidationIssue(ctx, "Query", "", {
    code: "query-cycle",
    cycle
  }));
  for (const stmt of stmts) {
    const nodes = stmt.kind === "state" ? [stmt.init] : stmt.kind === "value" ? [stmt.expr] : stmt.kind === "query" || stmt.kind === "mutation" ? stmt.call.args : [];
    for (const node of nodes) for (const dep of collectQueryDeps(node)) {
      if (dep === partialRef?.name && partialRef.stmts.has(stmt)) continue;
      if (!(dep in stateDeclarations)) stateDeclarations[dep] = null;
    }
  }
  return {
    stateDeclarations,
    queryStatements,
    mutationStatements
  };
}
var DEFAULT_ROOT_STATEMENT_ID = "root";
function isComponentCall(node) {
  return node?.k === "Comp" && !node.fn && !isBuiltin(node.name) && !isReservedCall(node.name);
}
function pickEntry(stmtMap, rootName) {
  if (stmtMap.has(DEFAULT_ROOT_STATEMENT_ID)) return {
    id: DEFAULT_ROOT_STATEMENT_ID,
    fallback: false
  };
  for (const stmt of stmtMap.values()) if (stmt.kind === "value" && isComponentCall(stmt.expr) && stmt.expr.name === rootName) return {
    id: stmt.id,
    fallback: true
  };
  return null;
}
function resolvesToComponentCall(node, syms) {
  const seen = /* @__PURE__ */ new Set();
  while (node?.k === "Ref" && !seen.has(node.n)) {
    seen.add(node.n);
    node = syms.get(node.n);
  }
  return isComponentCall(node);
}
function containsComponent(node) {
  let found2 = false;
  walkAST(node, (current) => {
    if (isComponentCall(current)) found2 = true;
  });
  return found2;
}
var stampedStatements = /* @__PURE__ */ new WeakSet();
var parsedStatements = /* @__PURE__ */ new WeakMap();
function buildResult(stmtMap, typedStmts, wasIncomplete, stmtCount, cat, rootName, partialRef) {
  const entry = pickEntry(stmtMap, rootName);
  const syms = /* @__PURE__ */ new Map();
  for (const [id, stmt] of stmtMap) {
    const expr = stmt.kind === "state" ? stmt.init : stmt.expr;
    syms.set(id, expr);
    if (!stampedStatements.has(expr)) {
      stampedStatements.add(expr);
      let n = 0;
      walkAST(expr, (node) => {
        if (isComponentCall(node)) node.componentId = node === expr ? id : `${id}.${n++}`;
      });
    }
  }
  const unres = [];
  const errors = [];
  const unreached = /* @__PURE__ */ new Set();
  for (const [id, stmt] of stmtMap) {
    if (id === entry?.id) continue;
    if (stmt.kind === "state" || stmt.kind === "query" || stmt.kind === "mutation") continue;
    unreached.add(id);
  }
  const ctx = {
    syms,
    cat,
    errors,
    unres,
    visited: /* @__PURE__ */ new Set(),
    partial: wasIncomplete,
    currentStatementId: entry?.id,
    unreached
  };
  let root = null;
  let rootExpression;
  if (entry) {
    const materialized = materializeValue(syms.get(entry.id), ctx);
    if (isElementNode(materialized)) root = withStatementId(materialized, entry.id);
    else if (isASTNode(materialized) && containsComponent(materialized)) rootExpression = materialized;
  }
  const { stateDeclarations, queryStatements, mutationStatements } = extractStatements(typedStmts, ctx, partialRef);
  ctx.currentStatementId = entry?.id;
  const component = rootName ?? "";
  if (!entry) pushValidationIssue(ctx, component, "", {
    code: "no-root",
    reason: "missing"
  });
  else if (!root && !rootExpression && !resolvesToComponentCall(syms.get(entry.id), syms)) pushValidationIssue(ctx, component, "", {
    code: "no-root",
    reason: "not-component"
  });
  else if (entry.fallback) pushValidationIssue(ctx, component, "", {
    code: "no-root",
    reason: root ? "fallback" : "missing"
  });
  const orphaned = entry ? [...unreached] : [];
  const result = {
    root,
    ...rootExpression ? { rootExpression } : {},
    meta: {
      incomplete: wasIncomplete,
      unresolved: unres,
      orphaned,
      statementCount: stmtCount,
      errors
    },
    stateDeclarations,
    queryStatements,
    mutationStatements
  };
  parsedStatements.set(result, {
    statements: syms,
    cat
  });
  return result;
}
var STATEMENT_START = /^\s*\$?[A-Za-z_]\w*\s*=(?!=)/;
var FENCE_LINE = /^[ \t]*```[ \t]*([\w.+-]*)[ \t]*(.*?)[ \t]*\r?$/;
function openerCode(tag, rest) {
  if (STATEMENT_START.test(rest)) return rest;
  if (tag && /^=(?!=)/.test(rest)) return tag + " " + rest;
  return null;
}
function scanCode(line, state) {
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (state.open) {
      if (c === "\\") i++;
      else if (c === '"') state.open = false;
    } else if (c === '"') state.open = true;
    else if (c === "(" || c === "[" || c === "{") state.depth++;
    else if ((c === ")" || c === "]" || c === "}") && state.depth > 0) state.depth--;
  }
}
function startsProgram(block) {
  return STATEMENT_START.test(block.replace(/^(\s*(\/\/|#)[^\n]*\n)+/, ""));
}
function stripFences(input) {
  if (!input.includes("```")) return input;
  const blocks = [];
  const outside = [];
  let body = null;
  let script = false;
  const scan = {
    open: false,
    depth: 0
  };
  for (const line of input.split("\n")) {
    const fence = scan.open ? null : FENCE_LINE.exec(line);
    if (!fence) {
      if (script) continue;
      (body ?? outside).push(line);
      if (scan.open || scan.depth > 0 || body !== null || STATEMENT_START.test(line)) scanCode(line, scan);
      continue;
    }
    scan.depth = 0;
    const [, tag = "", rest = ""] = fence;
    if (body !== null) {
      if (!script) blocks.push(body.join("\n"));
      body = null;
      script = false;
      continue;
    }
    if (rest.includes("```")) continue;
    const code = openerCode(tag, rest);
    script = tag.toLowerCase() === "openui-js";
    body = code === null ? [] : [code];
  }
  if (body !== null && !script) blocks.push(body.join("\n"));
  if (blocks.some(startsProgram)) return blocks.join("\n");
  return outside.some((l) => STATEMENT_START.test(l)) || blocks.every((b) => b.trim() === "") ? outside.join("\n") : blocks.join("\n");
}
function stripComments(input) {
  let inStr = false;
  return input.split("\n").map((line) => {
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inStr) {
        if (c === "\\" && i + 1 < line.length) {
          i++;
          continue;
        }
        if (c === inStr) inStr = false;
        continue;
      }
      if (c === '"' || c === "'") {
        inStr = c;
        continue;
      }
      if (c === "/" && line[i + 1] === "/") return line.substring(0, i).trimEnd();
      if (c === "#") return line.substring(0, i).trimEnd();
    }
    return line;
  }).join("\n");
}
function preprocess(input) {
  return stripComments(stripFences(input.trim())).trim();
}
function parse(input, cat, rootName) {
  const trimmed = preprocess(input);
  if (!trimmed) return emptyResult();
  const { text, wasIncomplete } = autoClose(trimmed);
  const stmts = split(tokenize(text));
  if (!stmts.length) return emptyResult(wasIncomplete);
  const stmtMap = /* @__PURE__ */ new Map();
  for (const s of stmts) {
    const stmt = classifyStatement(s, parseExpression(s.tokens));
    stmtMap.set(s.id, stmt);
  }
  return buildResult(stmtMap, [...stmtMap.values()], wasIncomplete, stmtMap.size, cat, rootName);
}
function createStreamParser(cat, rootName) {
  let buf = "";
  let cleaned = "";
  let completedEnd = 0;
  const completedStmtMap = /* @__PURE__ */ new Map();
  let completedCount = 0;
  function addStmt(text) {
    const t = text.trim();
    if (!t) return;
    for (const s of split(tokenize(t))) {
      const stmt = classifyStatement(s, parseExpression(s.tokens));
      completedStmtMap.set(s.id, stmt);
      completedCount++;
    }
  }
  function refreshCleaned() {
    const next = preprocess(buf);
    if (!next.startsWith(cleaned.slice(0, completedEnd))) {
      completedEnd = 0;
      completedStmtMap.clear();
      completedCount = 0;
    }
    cleaned = next;
  }
  function scanNewCompleted() {
    let depth = 0, ternaryDepth = 0, inStr = false, esc = false;
    let stmtStart = completedEnd;
    for (let i = completedEnd; i < cleaned.length; i++) {
      const c = cleaned[i];
      if (esc) {
        esc = false;
        continue;
      }
      if (c === "\\" && inStr) {
        esc = true;
        continue;
      }
      if (inStr) {
        if (c === inStr) inStr = false;
        continue;
      }
      if (c === '"' || c === "'") {
        inStr = c;
        continue;
      }
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") depth = Math.max(0, depth - 1);
      else if (c === "?" && depth === 0) ternaryDepth++;
      else if (c === ":" && depth === 0 && ternaryDepth > 0) ternaryDepth--;
      else if (c === "\n" && depth <= 0 && ternaryDepth <= 0) {
        let peek = i + 1;
        while (peek < cleaned.length && (cleaned[peek] === " " || cleaned[peek] === "	" || cleaned[peek] === "\r" || cleaned[peek] === "\n")) peek++;
        if (peek < cleaned.length && (cleaned[peek] === "?" || cleaned[peek] === ":" && ternaryDepth > 0)) continue;
        const t = cleaned.slice(stmtStart, i).trim();
        if (t) addStmt(t);
        stmtStart = i + 1;
        completedEnd = i + 1;
      }
    }
    return stmtStart;
  }
  function currentResult(complete = false) {
    refreshCleaned();
    const pendingStart = scanNewCompleted();
    const pendingText = cleaned.slice(pendingStart).trim();
    if (!pendingText) {
      if (completedCount === 0) return emptyResult();
      return buildResult(completedStmtMap, [...completedStmtMap.values()], false, completedCount, cat, rootName);
    }
    const { text: closed, wasIncomplete } = autoClose(pendingText);
    const stmts = split(tokenize(closed));
    if (!stmts.length) {
      if (completedCount === 0) return emptyResult(wasIncomplete);
      return buildResult(completedStmtMap, [...completedStmtMap.values()], wasIncomplete, completedCount, cat, rootName);
    }
    const allStmtMap = new Map(completedStmtMap);
    const pendingStmts = /* @__PURE__ */ new Set();
    for (const s of stmts) {
      if (completedStmtMap.has(s.id) && wasIncomplete) continue;
      const stmt = classifyStatement(s, parseExpression(s.tokens));
      allStmtMap.set(s.id, stmt);
      pendingStmts.add(stmt);
    }
    const tail = complete ? void 0 : /\$\w+$/.exec(buf)?.[0];
    const tailName = tail && pendingText.endsWith(tail) && !new RegExp(`\\${tail}(?!\\w)`).test(pendingText.slice(0, -tail.length)) ? tail : void 0;
    return buildResult(allStmtMap, [...allStmtMap.values()], wasIncomplete, completedCount + stmts.length, cat, rootName, tailName ? {
      name: tailName,
      stmts: pendingStmts
    } : void 0);
  }
  function reset() {
    buf = "";
    cleaned = "";
    completedEnd = 0;
    completedStmtMap.clear();
    completedCount = 0;
  }
  return {
    push(chunk, complete) {
      buf += chunk;
      return currentResult(complete);
    },
    set(fullText, complete) {
      if (fullText.length < buf.length || !fullText.startsWith(buf)) reset();
      const delta = fullText.slice(buf.length);
      if (delta) buf += delta;
      return currentResult(complete);
    },
    getResult: currentResult
  };
}
function inlineDataRefs(node, defs, inlining) {
  if (!node || typeof node !== "object") return node;
  const { $ref: ref, ...beside } = node;
  if (typeof ref === "string") {
    if (!defs.has(ref) || inlining?.has(ref)) return node;
    return {
      ...inlineDataRefs(defs.get(ref), defs, new Set(inlining).add(ref)),
      ...beside
    };
  }
  const copy = Array.isArray(node) ? [...node] : { ...node };
  let changed = false;
  for (const [key, value] of Object.entries(copy)) {
    copy[key] = inlineDataRefs(value, defs, inlining);
    changed ||= copy[key] !== value;
  }
  return changed ? copy : node;
}
function compileParams(def, defs) {
  const properties = def.properties ?? {};
  const required = def.required ?? [];
  return Object.keys(properties).map((key) => {
    const schema = defs.size ? inlineDataRefs(properties[key], defs) : properties[key];
    return {
      name: key,
      required: required.includes(key),
      defaultValue: getSchemaDefaultValue(schema),
      schema
    };
  });
}
function compileSchema(schema) {
  const map = /* @__PURE__ */ new Map();
  const components = schema.properties && new Set(Object.keys(schema.properties));
  const defs = /* @__PURE__ */ new Map();
  const actionNames = /* @__PURE__ */ new Set([...Object.keys(ACTION_DEFS), ...Object.keys(schema.actions ?? {})]);
  for (const [name, body] of Object.entries(schema.$defs ?? {})) {
    if (/^__schema\d+$/.test(name)) continue;
    if (components ? !components.has(name) : actionNames.has(name)) defs.set(`#/$defs/${name}`, body);
  }
  for (const [name, def] of Object.entries(schema.$defs ?? {})) {
    if (components ? !components.has(name) : defs.has(`#/$defs/${name}`)) continue;
    map.set(name, { params: compileParams(def, defs) });
  }
  map.callDefs = new Map(BUILTIN_CALLS);
  for (const [name, fn] of Object.entries(schema.functions ?? {})) map.callDefs.set(name, {
    kind: "function",
    params: compileParams(fn.params, defs)
  });
  for (const [name, action] of Object.entries(schema.actions ?? {})) map.callDefs.set(name, {
    kind: "action",
    params: compileParams(action.params, defs)
  });
  return map;
}
function createParser(schema, rootName) {
  const paramMap = compileSchema(schema);
  return { parse(input) {
    const telemetry = prepareParserParseTelemetry();
    try {
      const result = parse(input, paramMap, rootName);
      captureParserParseResult(telemetry, result);
      return result;
    } catch (error) {
      captureParserParseException(telemetry);
      throw error;
    }
  } };
}
function createStreamingParser(schema, rootName) {
  return createStreamParser(compileSchema(schema), rootName);
}
var found = () => ({
  queries: /* @__PURE__ */ new Set(),
  via: /* @__PURE__ */ new Set(),
  state: /* @__PURE__ */ new Set(),
  components: /* @__PURE__ */ new Set(),
  leads: false
});
var NOTHING = found();
export {
  createParser,
  createStreamingParser,
  parse
};
