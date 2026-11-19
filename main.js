var __create = Object.create;
var __getProtoOf = Object.getPrototypeOf;
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toESMCache_node;
var __toESMCache_esm;
var __toESM = (mod, isNodeMode, target) => {
  var canCache = mod != null && typeof mod === "object";
  if (canCache) {
    var cache = isNodeMode ? __toESMCache_node ??= new WeakMap : __toESMCache_esm ??= new WeakMap;
    var cached = cache.get(mod);
    if (cached)
      return cached;
  }
  target = mod != null ? __create(__getProtoOf(mod)) : {};
  const to = isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target;
  for (let key of __getOwnPropNames(mod))
    if (!__hasOwnProp.call(to, key))
      __defProp(to, key, {
        get: __accessProp.bind(mod, key),
        enumerable: true
      });
  if (canCache)
    cache.set(mod, to);
  return to;
};
var __toCommonJS = (from) => {
  var entry = (__moduleCache ??= new WeakMap).get(from), desc;
  if (entry)
    return entry;
  entry = __defProp({}, "__esModule", { value: true });
  if (from && typeof from === "object" || typeof from === "function") {
    for (var key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(entry, key))
        __defProp(entry, key, {
          get: __accessProp.bind(from, key),
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
        });
  }
  __moduleCache.set(from, entry);
  return entry;
};
var __moduleCache;
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);
var __returnValue = (v) => v;
function __exportSetter(name, newValue) {
  this[name] = __returnValue.bind(null, newValue);
}
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: __exportSetter.bind(all, name)
    });
};

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS((exports2) => {
  var ALIAS = Symbol.for("yaml.alias");
  var DOC = Symbol.for("yaml.document");
  var MAP = Symbol.for("yaml.map");
  var PAIR = Symbol.for("yaml.pair");
  var SCALAR = Symbol.for("yaml.scalar");
  var SEQ = Symbol.for("yaml.seq");
  var NODE_TYPE = Symbol.for("yaml.node.type");
  var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
  var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
  var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
  var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
  var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
  var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
  function isCollection(node) {
    if (node && typeof node === "object")
      switch (node[NODE_TYPE]) {
        case MAP:
        case SEQ:
          return true;
      }
    return false;
  }
  function isNode(node) {
    if (node && typeof node === "object")
      switch (node[NODE_TYPE]) {
        case ALIAS:
        case MAP:
        case SCALAR:
        case SEQ:
          return true;
      }
    return false;
  }
  var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
  exports2.ALIAS = ALIAS;
  exports2.DOC = DOC;
  exports2.MAP = MAP;
  exports2.NODE_TYPE = NODE_TYPE;
  exports2.PAIR = PAIR;
  exports2.SCALAR = SCALAR;
  exports2.SEQ = SEQ;
  exports2.hasAnchor = hasAnchor;
  exports2.isAlias = isAlias;
  exports2.isCollection = isCollection;
  exports2.isDocument = isDocument;
  exports2.isMap = isMap;
  exports2.isNode = isNode;
  exports2.isPair = isPair;
  exports2.isScalar = isScalar;
  exports2.isSeq = isSeq;
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS((exports2) => {
  var identity = require_identity();
  var BREAK = Symbol("break visit");
  var SKIP = Symbol("skip children");
  var REMOVE = Symbol("remove node");
  function visit(node, visitor) {
    const visitor_ = initVisitor(visitor);
    if (identity.isDocument(node)) {
      const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
      if (cd === REMOVE)
        node.contents = null;
    } else
      visit_(null, node, visitor_, Object.freeze([]));
  }
  visit.BREAK = BREAK;
  visit.SKIP = SKIP;
  visit.REMOVE = REMOVE;
  function visit_(key, node, visitor, path) {
    const ctrl = callVisitor(key, node, visitor, path);
    if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visit_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (identity.isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0;i < node.items.length; ++i) {
          const ci = visit_(i, node.items[i], visitor, path);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            node.items.splice(i, 1);
            i -= 1;
          }
        }
      } else if (identity.isPair(node)) {
        path = Object.freeze(path.concat(node));
        const ck = visit_("key", node.key, visitor, path);
        if (ck === BREAK)
          return BREAK;
        else if (ck === REMOVE)
          node.key = null;
        const cv = visit_("value", node.value, visitor, path);
        if (cv === BREAK)
          return BREAK;
        else if (cv === REMOVE)
          node.value = null;
      }
    }
    return ctrl;
  }
  async function visitAsync(node, visitor) {
    const visitor_ = initVisitor(visitor);
    if (identity.isDocument(node)) {
      const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
      if (cd === REMOVE)
        node.contents = null;
    } else
      await visitAsync_(null, node, visitor_, Object.freeze([]));
  }
  visitAsync.BREAK = BREAK;
  visitAsync.SKIP = SKIP;
  visitAsync.REMOVE = REMOVE;
  async function visitAsync_(key, node, visitor, path) {
    const ctrl = await callVisitor(key, node, visitor, path);
    if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visitAsync_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (identity.isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0;i < node.items.length; ++i) {
          const ci = await visitAsync_(i, node.items[i], visitor, path);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            node.items.splice(i, 1);
            i -= 1;
          }
        }
      } else if (identity.isPair(node)) {
        path = Object.freeze(path.concat(node));
        const ck = await visitAsync_("key", node.key, visitor, path);
        if (ck === BREAK)
          return BREAK;
        else if (ck === REMOVE)
          node.key = null;
        const cv = await visitAsync_("value", node.value, visitor, path);
        if (cv === BREAK)
          return BREAK;
        else if (cv === REMOVE)
          node.value = null;
      }
    }
    return ctrl;
  }
  function initVisitor(visitor) {
    if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
      return Object.assign({
        Alias: visitor.Node,
        Map: visitor.Node,
        Scalar: visitor.Node,
        Seq: visitor.Node
      }, visitor.Value && {
        Map: visitor.Value,
        Scalar: visitor.Value,
        Seq: visitor.Value
      }, visitor.Collection && {
        Map: visitor.Collection,
        Seq: visitor.Collection
      }, visitor);
    }
    return visitor;
  }
  function callVisitor(key, node, visitor, path) {
    if (typeof visitor === "function")
      return visitor(key, node, path);
    if (identity.isMap(node))
      return visitor.Map?.(key, node, path);
    if (identity.isSeq(node))
      return visitor.Seq?.(key, node, path);
    if (identity.isPair(node))
      return visitor.Pair?.(key, node, path);
    if (identity.isScalar(node))
      return visitor.Scalar?.(key, node, path);
    if (identity.isAlias(node))
      return visitor.Alias?.(key, node, path);
    return;
  }
  function replaceNode(key, path, node) {
    const parent = path[path.length - 1];
    if (identity.isCollection(parent)) {
      parent.items[key] = node;
    } else if (identity.isPair(parent)) {
      if (key === "key")
        parent.key = node;
      else
        parent.value = node;
    } else if (identity.isDocument(parent)) {
      parent.contents = node;
    } else {
      const pt = identity.isAlias(parent) ? "alias" : "scalar";
      throw new Error(`Cannot replace node with ${pt} parent`);
    }
  }
  exports2.visit = visit;
  exports2.visitAsync = visitAsync;
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS((exports2) => {
  var identity = require_identity();
  var visit = require_visit();
  var escapeChars = {
    "!": "%21",
    ",": "%2C",
    "[": "%5B",
    "]": "%5D",
    "{": "%7B",
    "}": "%7D"
  };
  var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);

  class Directives {
    constructor(yaml, tags) {
      this.docStart = null;
      this.docEnd = false;
      this.yaml = Object.assign({}, Directives.defaultYaml, yaml);
      this.tags = Object.assign({}, Directives.defaultTags, tags);
    }
    clone() {
      const copy = new Directives(this.yaml, this.tags);
      copy.docStart = this.docStart;
      return copy;
    }
    atDocument() {
      const res = new Directives(this.yaml, this.tags);
      switch (this.yaml.version) {
        case "1.1":
          this.atNextDocument = true;
          break;
        case "1.2":
          this.atNextDocument = false;
          this.yaml = {
            explicit: Directives.defaultYaml.explicit,
            version: "1.2"
          };
          this.tags = Object.assign({}, Directives.defaultTags);
          break;
      }
      return res;
    }
    add(line, onError) {
      if (this.atNextDocument) {
        this.yaml = { explicit: Directives.defaultYaml.explicit, version: "1.1" };
        this.tags = Object.assign({}, Directives.defaultTags);
        this.atNextDocument = false;
      }
      const parts = line.trim().split(/[ \t]+/);
      const name = parts.shift();
      switch (name) {
        case "%TAG": {
          if (parts.length !== 2) {
            onError(0, "%TAG directive should contain exactly two parts");
            if (parts.length < 2)
              return false;
          }
          const [handle, prefix] = parts;
          this.tags[handle] = prefix;
          return true;
        }
        case "%YAML": {
          this.yaml.explicit = true;
          if (parts.length !== 1) {
            onError(0, "%YAML directive should contain exactly one part");
            return false;
          }
          const [version] = parts;
          if (version === "1.1" || version === "1.2") {
            this.yaml.version = version;
            return true;
          } else {
            const isValid = /^\d+\.\d+$/.test(version);
            onError(6, `Unsupported YAML version ${version}`, isValid);
            return false;
          }
        }
        default:
          onError(0, `Unknown directive ${name}`, true);
          return false;
      }
    }
    tagName(source, onError) {
      if (source === "!")
        return "!";
      if (source[0] !== "!") {
        onError(`Not a valid tag: ${source}`);
        return null;
      }
      if (source[1] === "<") {
        const verbatim = source.slice(2, -1);
        if (verbatim === "!" || verbatim === "!!") {
          onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
          return null;
        }
        if (source[source.length - 1] !== ">")
          onError("Verbatim tags must end with a >");
        return verbatim;
      }
      const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
      if (!suffix)
        onError(`The ${source} tag has no suffix`);
      const prefix = this.tags[handle];
      if (prefix) {
        try {
          return prefix + decodeURIComponent(suffix);
        } catch (error) {
          onError(String(error));
          return null;
        }
      }
      if (handle === "!")
        return source;
      onError(`Could not resolve tag: ${source}`);
      return null;
    }
    tagString(tag) {
      for (const [handle, prefix] of Object.entries(this.tags)) {
        if (tag.startsWith(prefix))
          return handle + escapeTagName(tag.substring(prefix.length));
      }
      return tag[0] === "!" ? tag : `!<${tag}>`;
    }
    toString(doc) {
      const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
      const tagEntries = Object.entries(this.tags);
      let tagNames;
      if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
        const tags = {};
        visit.visit(doc.contents, (_key, node) => {
          if (identity.isNode(node) && node.tag)
            tags[node.tag] = true;
        });
        tagNames = Object.keys(tags);
      } else
        tagNames = [];
      for (const [handle, prefix] of tagEntries) {
        if (handle === "!!" && prefix === "tag:yaml.org,2002:")
          continue;
        if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
          lines.push(`%TAG ${handle} ${prefix}`);
      }
      return lines.join(`
`);
    }
  }
  Directives.defaultYaml = { explicit: false, version: "1.2" };
  Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
  exports2.Directives = Directives;
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS((exports2) => {
  var identity = require_identity();
  var visit = require_visit();
  function anchorIsValid(anchor) {
    if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
      const sa = JSON.stringify(anchor);
      const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
      throw new Error(msg);
    }
    return true;
  }
  function anchorNames(root) {
    const anchors = new Set;
    visit.visit(root, {
      Value(_key, node) {
        if (node.anchor)
          anchors.add(node.anchor);
      }
    });
    return anchors;
  }
  function findNewAnchor(prefix, exclude) {
    for (let i = 1;; ++i) {
      const name = `${prefix}${i}`;
      if (!exclude.has(name))
        return name;
    }
  }
  function createNodeAnchors(doc, prefix) {
    const aliasObjects = [];
    const sourceObjects = new Map;
    let prevAnchors = null;
    return {
      onAnchor: (source) => {
        aliasObjects.push(source);
        prevAnchors ?? (prevAnchors = anchorNames(doc));
        const anchor = findNewAnchor(prefix, prevAnchors);
        prevAnchors.add(anchor);
        return anchor;
      },
      setAnchors: () => {
        for (const source of aliasObjects) {
          const ref = sourceObjects.get(source);
          if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
            ref.node.anchor = ref.anchor;
          } else {
            const error = new Error("Failed to resolve repeated object (this should not happen)");
            error.source = source;
            throw error;
          }
        }
      },
      sourceObjects
    };
  }
  exports2.anchorIsValid = anchorIsValid;
  exports2.anchorNames = anchorNames;
  exports2.createNodeAnchors = createNodeAnchors;
  exports2.findNewAnchor = findNewAnchor;
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS((exports2) => {
  function applyReviver(reviver, obj, key, val) {
    if (val && typeof val === "object") {
      if (Array.isArray(val)) {
        for (let i = 0, len = val.length;i < len; ++i) {
          const v0 = val[i];
          const v1 = applyReviver(reviver, val, String(i), v0);
          if (v1 === undefined)
            delete val[i];
          else if (v1 !== v0)
            val[i] = v1;
        }
      } else if (val instanceof Map) {
        for (const k of Array.from(val.keys())) {
          const v0 = val.get(k);
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === undefined)
            val.delete(k);
          else if (v1 !== v0)
            val.set(k, v1);
        }
      } else if (val instanceof Set) {
        for (const v0 of Array.from(val)) {
          const v1 = applyReviver(reviver, val, v0, v0);
          if (v1 === undefined)
            val.delete(v0);
          else if (v1 !== v0) {
            val.delete(v0);
            val.add(v1);
          }
        }
      } else {
        for (const [k, v0] of Object.entries(val)) {
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === undefined)
            delete val[k];
          else if (v1 !== v0)
            val[k] = v1;
        }
      }
    }
    return reviver.call(obj, key, val);
  }
  exports2.applyReviver = applyReviver;
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS((exports2) => {
  var identity = require_identity();
  function toJS(value, arg, ctx) {
    if (Array.isArray(value))
      return value.map((v, i) => toJS(v, String(i), ctx));
    if (value && typeof value.toJSON === "function") {
      if (!ctx || !identity.hasAnchor(value))
        return value.toJSON(arg, ctx);
      const data = { aliasCount: 0, count: 1, res: undefined };
      ctx.anchors.set(value, data);
      ctx.onCreate = (res2) => {
        data.res = res2;
        delete ctx.onCreate;
      };
      const res = value.toJSON(arg, ctx);
      if (ctx.onCreate)
        ctx.onCreate(res);
      return res;
    }
    if (typeof value === "bigint" && !ctx?.keep)
      return Number(value);
    return value;
  }
  exports2.toJS = toJS;
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS((exports2) => {
  var applyReviver = require_applyReviver();
  var identity = require_identity();
  var toJS = require_toJS();

  class NodeBase {
    constructor(type) {
      Object.defineProperty(this, identity.NODE_TYPE, { value: type });
    }
    clone() {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      if (!identity.isDocument(doc))
        throw new TypeError("A document argument is required");
      const ctx = {
        anchors: new Map,
        doc,
        keep: true,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS.toJS(this, "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res: res2 } of ctx.anchors.values())
          onAnchor(res2, count);
      return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
    }
  }
  exports2.NodeBase = NodeBase;
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS((exports2) => {
  var anchors = require_anchors();
  var visit = require_visit();
  var identity = require_identity();
  var Node = require_Node();
  var toJS = require_toJS();

  class Alias extends Node.NodeBase {
    constructor(source) {
      super(identity.ALIAS);
      this.source = source;
      Object.defineProperty(this, "tag", {
        set() {
          throw new Error("Alias nodes cannot have tags");
        }
      });
    }
    resolve(doc, ctx) {
      if (ctx?.maxAliasCount === 0)
        throw new ReferenceError("Alias resolution is disabled");
      let nodes;
      if (ctx?.aliasResolveCache) {
        nodes = ctx.aliasResolveCache;
      } else {
        nodes = [];
        visit.visit(doc, {
          Node: (_key, node) => {
            if (identity.isAlias(node) || identity.hasAnchor(node))
              nodes.push(node);
          }
        });
        if (ctx)
          ctx.aliasResolveCache = nodes;
      }
      let found = undefined;
      for (const node of nodes) {
        if (node === this)
          break;
        if (node.anchor === this.source)
          found = node;
      }
      if (found && ctx) {
        const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
        let data = anchors2.get(found);
        if (!data) {
          toJS.toJS(found, null, ctx);
          data = anchors2.get(found);
        }
        if (data?.res === undefined) {
          const msg = "This should not happen: Alias anchor was not resolved?";
          throw new ReferenceError(msg);
        }
        if (maxAliasCount >= 0) {
          data.count += 1;
          if (data.aliasCount === 0)
            data.aliasCount = getAliasCount(doc2, found, anchors2);
          if (data.count * data.aliasCount > maxAliasCount) {
            const msg = "Excessive alias count indicates a resource exhaustion attack";
            throw new ReferenceError(msg);
          }
        }
      }
      return found;
    }
    toJSON(_arg, ctx) {
      if (!ctx)
        return { source: this.source };
      const source = this.resolve(ctx.doc, ctx);
      if (!source) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new ReferenceError(msg);
      }
      return ctx.anchors.get(source).res;
    }
    toString(ctx, _onComment, _onChompKeep) {
      const src = `*${this.source}`;
      if (ctx) {
        anchors.anchorIsValid(this.source);
        if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new Error(msg);
        }
        if (ctx.implicitKey)
          return `${src} `;
      }
      return src;
    }
  }
  function getAliasCount(doc, node, anchors2) {
    if (identity.isAlias(node)) {
      const source = node.resolve(doc);
      const anchor = anchors2 && source && anchors2.get(source);
      return anchor ? anchor.count * anchor.aliasCount : 0;
    } else if (identity.isCollection(node)) {
      let count = 0;
      for (const item of node.items) {
        const c = getAliasCount(doc, item, anchors2);
        if (c > count)
          count = c;
      }
      return count;
    } else if (identity.isPair(node)) {
      const kc = getAliasCount(doc, node.key, anchors2);
      const vc = getAliasCount(doc, node.value, anchors2);
      return Math.max(kc, vc);
    }
    return 1;
  }
  exports2.Alias = Alias;
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS((exports2) => {
  var identity = require_identity();
  var Node = require_Node();
  var toJS = require_toJS();
  var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";

  class Scalar extends Node.NodeBase {
    constructor(value) {
      super(identity.SCALAR);
      this.value = value;
    }
    toJSON(arg, ctx) {
      return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
    }
    toString() {
      return String(this.value);
    }
  }
  Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
  Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
  Scalar.PLAIN = "PLAIN";
  Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
  Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
  exports2.Scalar = Scalar;
  exports2.isScalarValue = isScalarValue;
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS((exports2) => {
  var Alias = require_Alias();
  var identity = require_identity();
  var Scalar = require_Scalar();
  var defaultTagPrefix = "tag:yaml.org,2002:";
  function findTagObject(value, tagName, tags) {
    if (tagName) {
      const match = tags.filter((t) => t.tag === tagName);
      const tagObj = match.find((t) => !t.format) ?? match[0];
      if (!tagObj)
        throw new Error(`Tag ${tagName} not found`);
      return tagObj;
    }
    return tags.find((t) => t.identify?.(value) && !t.format);
  }
  function createNode(value, tagName, ctx) {
    if (identity.isDocument(value))
      value = value.contents;
    if (identity.isNode(value))
      return value;
    if (identity.isPair(value)) {
      const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
      map.items.push(value);
      return map;
    }
    if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
      value = value.valueOf();
    }
    const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
    let ref = undefined;
    if (aliasDuplicateObjects && value && typeof value === "object") {
      ref = sourceObjects.get(value);
      if (ref) {
        ref.anchor ?? (ref.anchor = onAnchor(value));
        return new Alias.Alias(ref.anchor);
      } else {
        ref = { anchor: null, node: null };
        sourceObjects.set(value, ref);
      }
    }
    if (tagName?.startsWith("!!"))
      tagName = defaultTagPrefix + tagName.slice(2);
    let tagObj = findTagObject(value, tagName, schema.tags);
    if (!tagObj) {
      if (value && typeof value.toJSON === "function") {
        value = value.toJSON();
      }
      if (!value || typeof value !== "object") {
        const node2 = new Scalar.Scalar(value);
        if (ref)
          ref.node = node2;
        return node2;
      }
      tagObj = value instanceof Map ? schema[identity.MAP] : (Symbol.iterator in Object(value)) ? schema[identity.SEQ] : schema[identity.MAP];
    }
    if (onTagObj) {
      onTagObj(tagObj);
      delete ctx.onTagObj;
    }
    const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
    if (tagName)
      node.tag = tagName;
    else if (!tagObj.default)
      node.tag = tagObj.tag;
    if (ref)
      ref.node = node;
    return node;
  }
  exports2.createNode = createNode;
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS((exports2) => {
  var createNode = require_createNode();
  var identity = require_identity();
  var Node = require_Node();
  function collectionFromPath(schema, path, value) {
    let v = value;
    for (let i = path.length - 1;i >= 0; --i) {
      const k = path[i];
      if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
        const a = [];
        a[k] = v;
        v = a;
      } else {
        v = new Map([[k, v]]);
      }
    }
    return createNode.createNode(v, undefined, {
      aliasDuplicateObjects: false,
      keepUndefined: false,
      onAnchor: () => {
        throw new Error("This should not happen, please report a bug.");
      },
      schema,
      sourceObjects: new Map
    });
  }
  var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;

  class Collection extends Node.NodeBase {
    constructor(type, schema) {
      super(type);
      Object.defineProperty(this, "schema", {
        value: schema,
        configurable: true,
        enumerable: false,
        writable: true
      });
    }
    clone(schema) {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (schema)
        copy.schema = schema;
      copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    addIn(path, value) {
      if (isEmptyPath(path))
        this.add(value);
      else {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (identity.isCollection(node))
          node.addIn(rest, value);
        else if (node === undefined && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
    deleteIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.delete(key);
      const node = this.get(key, true);
      if (identity.isCollection(node))
        return node.deleteIn(rest);
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
    getIn(path, keepScalar) {
      const [key, ...rest] = path;
      const node = this.get(key, true);
      if (rest.length === 0)
        return !keepScalar && identity.isScalar(node) ? node.value : node;
      else
        return identity.isCollection(node) ? node.getIn(rest, keepScalar) : undefined;
    }
    hasAllNullValues(allowScalar) {
      return this.items.every((node) => {
        if (!identity.isPair(node))
          return false;
        const n = node.value;
        return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
      });
    }
    hasIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.has(key);
      const node = this.get(key, true);
      return identity.isCollection(node) ? node.hasIn(rest) : false;
    }
    setIn(path, value) {
      const [key, ...rest] = path;
      if (rest.length === 0) {
        this.set(key, value);
      } else {
        const node = this.get(key, true);
        if (identity.isCollection(node))
          node.setIn(rest, value);
        else if (node === undefined && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
  }
  exports2.Collection = Collection;
  exports2.collectionFromPath = collectionFromPath;
  exports2.isEmptyPath = isEmptyPath;
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS((exports2) => {
  var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
  function indentComment(comment, indent) {
    if (/^\n+$/.test(comment))
      return comment.substring(1);
    return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
  }
  var lineComment = (str, indent, comment) => str.endsWith(`
`) ? indentComment(comment, indent) : comment.includes(`
`) ? `
` + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
  exports2.indentComment = indentComment;
  exports2.lineComment = lineComment;
  exports2.stringifyComment = stringifyComment;
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS((exports2) => {
  var FOLD_FLOW = "flow";
  var FOLD_BLOCK = "block";
  var FOLD_QUOTED = "quoted";
  function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
    if (!lineWidth || lineWidth < 0)
      return text;
    if (lineWidth < minContentWidth)
      minContentWidth = 0;
    const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
    if (text.length <= endStep)
      return text;
    const folds = [];
    const escapedFolds = {};
    let end = lineWidth - indent.length;
    if (typeof indentAtStart === "number") {
      if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
        folds.push(0);
      else
        end = lineWidth - indentAtStart;
    }
    let split = undefined;
    let prev = undefined;
    let overflow = false;
    let i = -1;
    let escStart = -1;
    let escEnd = -1;
    if (mode === FOLD_BLOCK) {
      i = consumeMoreIndentedLines(text, i, indent.length);
      if (i !== -1)
        end = i + endStep;
    }
    for (let ch;ch = text[i += 1]; ) {
      if (mode === FOLD_QUOTED && ch === "\\") {
        escStart = i;
        switch (text[i + 1]) {
          case "x":
            i += 3;
            break;
          case "u":
            i += 5;
            break;
          case "U":
            i += 9;
            break;
          default:
            i += 1;
        }
        escEnd = i;
      }
      if (ch === `
`) {
        if (mode === FOLD_BLOCK)
          i = consumeMoreIndentedLines(text, i, indent.length);
        end = i + indent.length + endStep;
        split = undefined;
      } else {
        if (ch === " " && prev && prev !== " " && prev !== `
` && prev !== "\t") {
          const next = text[i + 1];
          if (next && next !== " " && next !== `
` && next !== "\t")
            split = i;
        }
        if (i >= end) {
          if (split) {
            folds.push(split);
            end = split + endStep;
            split = undefined;
          } else if (mode === FOLD_QUOTED) {
            while (prev === " " || prev === "\t") {
              prev = ch;
              ch = text[i += 1];
              overflow = true;
            }
            const j = i > escEnd + 1 ? i - 2 : escStart - 1;
            if (escapedFolds[j])
              return text;
            folds.push(j);
            escapedFolds[j] = true;
            end = j + endStep;
            split = undefined;
          } else {
            overflow = true;
          }
        }
      }
      prev = ch;
    }
    if (overflow && onOverflow)
      onOverflow();
    if (folds.length === 0)
      return text;
    if (onFold)
      onFold();
    let res = text.slice(0, folds[0]);
    for (let i2 = 0;i2 < folds.length; ++i2) {
      const fold = folds[i2];
      const end2 = folds[i2 + 1] || text.length;
      if (fold === 0)
        res = `
${indent}${text.slice(0, end2)}`;
      else {
        if (mode === FOLD_QUOTED && escapedFolds[fold])
          res += `${text[fold]}\\`;
        res += `
${indent}${text.slice(fold + 1, end2)}`;
      }
    }
    return res;
  }
  function consumeMoreIndentedLines(text, i, indent) {
    let end = i;
    let start = i + 1;
    let ch = text[start];
    while (ch === " " || ch === "\t") {
      if (i < start + indent) {
        ch = text[++i];
      } else {
        do {
          ch = text[++i];
        } while (ch && ch !== `
`);
        end = i;
        start = i + 1;
        ch = text[start];
      }
    }
    return end;
  }
  exports2.FOLD_BLOCK = FOLD_BLOCK;
  exports2.FOLD_FLOW = FOLD_FLOW;
  exports2.FOLD_QUOTED = FOLD_QUOTED;
  exports2.foldFlowLines = foldFlowLines;
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  var foldFlowLines = require_foldFlowLines();
  var getFoldOptions = (ctx, isBlock) => ({
    indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
    lineWidth: ctx.options.lineWidth,
    minContentWidth: ctx.options.minContentWidth
  });
  var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
  function lineLengthOverLimit(str, lineWidth, indentLength) {
    if (!lineWidth || lineWidth < 0)
      return false;
    const limit = lineWidth - indentLength;
    const strLen = str.length;
    if (strLen <= limit)
      return false;
    for (let i = 0, start = 0;i < strLen; ++i) {
      if (str[i] === `
`) {
        if (i - start > limit)
          return true;
        start = i + 1;
        if (strLen - start <= limit)
          return false;
      }
    }
    return true;
  }
  function doubleQuotedString(value, ctx) {
    const json = JSON.stringify(value);
    if (ctx.options.doubleQuotedAsJSON)
      return json;
    const { implicitKey } = ctx;
    const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
    const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
    let str = "";
    let start = 0;
    for (let i = 0, ch = json[i];ch; ch = json[++i]) {
      if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
        str += json.slice(start, i) + "\\ ";
        i += 1;
        start = i;
        ch = "\\";
      }
      if (ch === "\\")
        switch (json[i + 1]) {
          case "u":
            {
              str += json.slice(start, i);
              const code = json.substr(i + 2, 4);
              switch (code) {
                case "0000":
                  str += "\\0";
                  break;
                case "0007":
                  str += "\\a";
                  break;
                case "000b":
                  str += "\\v";
                  break;
                case "001b":
                  str += "\\e";
                  break;
                case "0085":
                  str += "\\N";
                  break;
                case "00a0":
                  str += "\\_";
                  break;
                case "2028":
                  str += "\\L";
                  break;
                case "2029":
                  str += "\\P";
                  break;
                default:
                  if (code.substr(0, 2) === "00")
                    str += "\\x" + code.substr(2);
                  else
                    str += json.substr(i, 6);
              }
              i += 5;
              start = i + 1;
            }
            break;
          case "n":
            if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
              i += 1;
            } else {
              str += json.slice(start, i) + `

`;
              while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                str += `
`;
                i += 2;
              }
              str += indent;
              if (json[i + 2] === " ")
                str += "\\";
              i += 1;
              start = i + 1;
            }
            break;
          default:
            i += 1;
        }
    }
    str = start ? str + json.slice(start) : json;
    return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
  }
  function singleQuotedString(value, ctx) {
    if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes(`
`) || /[ \t]\n|\n[ \t]/.test(value))
      return doubleQuotedString(value, ctx);
    const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
    const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
    return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
  }
  function quotedString(value, ctx) {
    const { singleQuote } = ctx.options;
    let qs;
    if (singleQuote === false)
      qs = doubleQuotedString;
    else {
      const hasDouble = value.includes('"');
      const hasSingle = value.includes("'");
      if (hasDouble && !hasSingle)
        qs = singleQuotedString;
      else if (hasSingle && !hasDouble)
        qs = doubleQuotedString;
      else
        qs = singleQuote ? singleQuotedString : doubleQuotedString;
    }
    return qs(value, ctx);
  }
  var blockEndNewlines;
  try {
    blockEndNewlines = new RegExp(`(^|(?<!
))
+(?!
|$)`, "g");
  } catch {
    blockEndNewlines = /\n+(?!\n|$)/g;
  }
  function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
    const { blockQuote, commentString, lineWidth } = ctx.options;
    if (!blockQuote || /\n[\t ]+$/.test(value)) {
      return quotedString(value, ctx);
    }
    const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
    const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
    if (!value)
      return literal ? `|
` : `>
`;
    let chomp;
    let endStart;
    for (endStart = value.length;endStart > 0; --endStart) {
      const ch = value[endStart - 1];
      if (ch !== `
` && ch !== "\t" && ch !== " ")
        break;
    }
    let end = value.substring(endStart);
    const endNlPos = end.indexOf(`
`);
    if (endNlPos === -1) {
      chomp = "-";
    } else if (value === end || endNlPos !== end.length - 1) {
      chomp = "+";
      if (onChompKeep)
        onChompKeep();
    } else {
      chomp = "";
    }
    if (end) {
      value = value.slice(0, -end.length);
      if (end[end.length - 1] === `
`)
        end = end.slice(0, -1);
      end = end.replace(blockEndNewlines, `$&${indent}`);
    }
    let startWithSpace = false;
    let startEnd;
    let startNlPos = -1;
    for (startEnd = 0;startEnd < value.length; ++startEnd) {
      const ch = value[startEnd];
      if (ch === " ")
        startWithSpace = true;
      else if (ch === `
`)
        startNlPos = startEnd;
      else
        break;
    }
    let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
    if (start) {
      value = value.substring(start.length);
      start = start.replace(/\n+/g, `$&${indent}`);
    }
    const indentSize = indent ? "2" : "1";
    let header = (startWithSpace ? indentSize : "") + chomp;
    if (comment) {
      header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
      if (onComment)
        onComment();
    }
    if (!literal) {
      const foldedValue = value.replace(/\n+/g, `
$&`).replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
      let literalFallback = false;
      const foldOptions = getFoldOptions(ctx, true);
      if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
        foldOptions.onOverflow = () => {
          literalFallback = true;
        };
      }
      const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
      if (!literalFallback)
        return `>${header}
${indent}${body}`;
    }
    value = value.replace(/\n+/g, `$&${indent}`);
    return `|${header}
${indent}${start}${value}${end}`;
  }
  function plainString(item, ctx, onComment, onChompKeep) {
    const { type, value } = item;
    const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
    if (implicitKey && value.includes(`
`) || inFlow && /[[\]{},]/.test(value)) {
      return quotedString(value, ctx);
    }
    if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
      return implicitKey || inFlow || !value.includes(`
`) ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
    }
    if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes(`
`)) {
      return blockString(item, ctx, onComment, onChompKeep);
    }
    if (containsDocumentMarker(value)) {
      if (indent === "") {
        ctx.forceBlockIndent = true;
        return blockString(item, ctx, onComment, onChompKeep);
      } else if (implicitKey && indent === indentStep) {
        return quotedString(value, ctx);
      }
    }
    const str = value.replace(/\n+/g, `$&
${indent}`);
    if (actualString) {
      const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
      const { compat, tags } = ctx.doc.schema;
      if (tags.some(test) || compat?.some(test))
        return quotedString(value, ctx);
    }
    return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
  }
  function stringifyString(item, ctx, onComment, onChompKeep) {
    const { implicitKey, inFlow } = ctx;
    const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
    let { type } = item;
    if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
      if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
        type = Scalar.Scalar.QUOTE_DOUBLE;
    }
    const _stringify = (_type) => {
      switch (_type) {
        case Scalar.Scalar.BLOCK_FOLDED:
        case Scalar.Scalar.BLOCK_LITERAL:
          return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
        case Scalar.Scalar.QUOTE_DOUBLE:
          return doubleQuotedString(ss.value, ctx);
        case Scalar.Scalar.QUOTE_SINGLE:
          return singleQuotedString(ss.value, ctx);
        case Scalar.Scalar.PLAIN:
          return plainString(ss, ctx, onComment, onChompKeep);
        default:
          return null;
      }
    };
    let res = _stringify(type);
    if (res === null) {
      const { defaultKeyType, defaultStringType } = ctx.options;
      const t = implicitKey && defaultKeyType || defaultStringType;
      res = _stringify(t);
      if (res === null)
        throw new Error(`Unsupported default string type ${t}`);
    }
    return res;
  }
  exports2.stringifyString = stringifyString;
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS((exports2) => {
  var anchors = require_anchors();
  var identity = require_identity();
  var stringifyComment = require_stringifyComment();
  var stringifyString = require_stringifyString();
  function createStringifyContext(doc, options) {
    const opt = Object.assign({
      blockQuote: true,
      commentString: stringifyComment.stringifyComment,
      defaultKeyType: null,
      defaultStringType: "PLAIN",
      directives: null,
      doubleQuotedAsJSON: false,
      doubleQuotedMinMultiLineLength: 40,
      falseStr: "false",
      flowCollectionPadding: true,
      indentSeq: true,
      lineWidth: 80,
      minContentWidth: 20,
      nullStr: "null",
      simpleKeys: false,
      singleQuote: null,
      trailingComma: false,
      trueStr: "true",
      verifyAliasOrder: true
    }, doc.schema.toStringOptions, options);
    let inFlow;
    switch (opt.collectionStyle) {
      case "block":
        inFlow = false;
        break;
      case "flow":
        inFlow = true;
        break;
      default:
        inFlow = null;
    }
    return {
      anchors: new Set,
      doc,
      flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
      indent: "",
      indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
      inFlow,
      options: opt
    };
  }
  function getTagObject(tags, item) {
    if (item.tag) {
      const match = tags.filter((t) => t.tag === item.tag);
      if (match.length > 0)
        return match.find((t) => t.format === item.format) ?? match[0];
    }
    let tagObj = undefined;
    let obj;
    if (identity.isScalar(item)) {
      obj = item.value;
      let match = tags.filter((t) => t.identify?.(obj));
      if (match.length > 1) {
        const testMatch = match.filter((t) => t.test);
        if (testMatch.length > 0)
          match = testMatch;
      }
      tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
    } else {
      obj = item;
      tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
    }
    if (!tagObj) {
      const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
      throw new Error(`Tag not resolved for ${name} value`);
    }
    return tagObj;
  }
  function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
    if (!doc.directives)
      return "";
    const props = [];
    const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
    if (anchor && anchors.anchorIsValid(anchor)) {
      anchors$1.add(anchor);
      props.push(`&${anchor}`);
    }
    const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
    if (tag)
      props.push(doc.directives.tagString(tag));
    return props.join(" ");
  }
  function stringify(item, ctx, onComment, onChompKeep) {
    if (identity.isPair(item))
      return item.toString(ctx, onComment, onChompKeep);
    if (identity.isAlias(item)) {
      if (ctx.doc.directives)
        return item.toString(ctx);
      if (ctx.resolvedAliases?.has(item)) {
        throw new TypeError(`Cannot stringify circular structure without alias nodes`);
      } else {
        if (ctx.resolvedAliases)
          ctx.resolvedAliases.add(item);
        else
          ctx.resolvedAliases = new Set([item]);
        item = item.resolve(ctx.doc);
      }
    }
    let tagObj = undefined;
    const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
    tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
    const props = stringifyProps(node, tagObj, ctx);
    if (props.length > 0)
      ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
    const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
    if (!props)
      return str;
    return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
  }
  exports2.createStringifyContext = createStringifyContext;
  exports2.stringify = stringify;
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS((exports2) => {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
    const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
    let keyComment = identity.isNode(key) && key.comment || null;
    if (simpleKeys) {
      if (keyComment) {
        throw new Error("With simple keys, key nodes cannot have comments");
      }
      if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
        const msg = "With simple keys, collection cannot be used as a key value";
        throw new Error(msg);
      }
    }
    let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
    ctx = Object.assign({}, ctx, {
      allNullValues: false,
      implicitKey: !explicitKey && (simpleKeys || !allNullValues),
      indent: indent + indentStep
    });
    let keyCommentDone = false;
    let chompKeep = false;
    let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
    if (!explicitKey && !ctx.inFlow && str.length > 1024) {
      if (simpleKeys)
        throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
      explicitKey = true;
    }
    if (ctx.inFlow) {
      if (allNullValues || value == null) {
        if (keyCommentDone && onComment)
          onComment();
        return str === "" ? "?" : explicitKey ? `? ${str}` : str;
      }
    } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
      str = `? ${str}`;
      if (keyComment && !keyCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    if (keyCommentDone)
      keyComment = null;
    if (explicitKey) {
      if (keyComment)
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      str = `? ${str}
${indent}:`;
    } else {
      str = `${str}:`;
      if (keyComment)
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
    }
    let vsb, vcb, valueComment;
    if (identity.isNode(value)) {
      vsb = !!value.spaceBefore;
      vcb = value.commentBefore;
      valueComment = value.comment;
    } else {
      vsb = false;
      vcb = null;
      valueComment = null;
      if (value && typeof value === "object")
        value = doc.createNode(value);
    }
    ctx.implicitKey = false;
    if (!explicitKey && !keyComment && identity.isScalar(value))
      ctx.indentAtStart = str.length + 1;
    chompKeep = false;
    if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
      ctx.indent = ctx.indent.substring(2);
    }
    let valueCommentDone = false;
    const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
    let ws = " ";
    if (keyComment || vsb || vcb) {
      ws = vsb ? `
` : "";
      if (vcb) {
        const cs = commentString(vcb);
        ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
      }
      if (valueStr === "" && !ctx.inFlow) {
        if (ws === `
` && valueComment)
          ws = `

`;
      } else {
        ws += `
${ctx.indent}`;
      }
    } else if (!explicitKey && identity.isCollection(value)) {
      const vs0 = valueStr[0];
      const nl0 = valueStr.indexOf(`
`);
      const hasNewline = nl0 !== -1;
      const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
      if (hasNewline || !flow) {
        let hasPropsLine = false;
        if (hasNewline && (vs0 === "&" || vs0 === "!")) {
          let sp0 = valueStr.indexOf(" ");
          if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
            sp0 = valueStr.indexOf(" ", sp0 + 1);
          }
          if (sp0 === -1 || nl0 < sp0)
            hasPropsLine = true;
        }
        if (!hasPropsLine)
          ws = `
${ctx.indent}`;
      }
    } else if (valueStr === "" || valueStr[0] === `
`) {
      ws = "";
    }
    str += ws + valueStr;
    if (ctx.inFlow) {
      if (valueCommentDone && onComment)
        onComment();
    } else if (valueComment && !valueCommentDone) {
      str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
    } else if (chompKeep && onChompKeep) {
      onChompKeep();
    }
    return str;
  }
  exports2.stringifyPair = stringifyPair;
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS((exports2) => {
  var node_process = require("process");
  function debug(logLevel, ...messages) {
    if (logLevel === "debug")
      console.log(...messages);
  }
  function warn(logLevel, warning) {
    if (logLevel === "debug" || logLevel === "warn") {
      if (typeof node_process.emitWarning === "function")
        node_process.emitWarning(warning);
      else
        console.warn(warning);
    }
  }
  exports2.debug = debug;
  exports2.warn = warn;
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS((exports2) => {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var MERGE_KEY = "<<";
  var merge = {
    identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
    default: "key",
    tag: "tag:yaml.org,2002:merge",
    test: /^<<$/,
    resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
      addToJSMap: addMergeToJSMap
    }),
    stringify: () => MERGE_KEY
  };
  var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
  function addMergeToJSMap(ctx, map, value) {
    const source = resolveAliasValue(ctx, value);
    if (identity.isSeq(source))
      for (const it of source.items)
        mergeValue(ctx, map, it);
    else if (Array.isArray(source))
      for (const it of source)
        mergeValue(ctx, map, it);
    else
      mergeValue(ctx, map, source);
  }
  function mergeValue(ctx, map, value) {
    const source = resolveAliasValue(ctx, value);
    if (!identity.isMap(source))
      throw new Error("Merge sources must be maps or map aliases");
    const srcMap = source.toJSON(null, ctx, Map);
    for (const [key, value2] of srcMap) {
      if (map instanceof Map) {
        if (!map.has(key))
          map.set(key, value2);
      } else if (map instanceof Set) {
        map.add(key);
      } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
        Object.defineProperty(map, key, {
          value: value2,
          writable: true,
          enumerable: true,
          configurable: true
        });
      }
    }
    return map;
  }
  function resolveAliasValue(ctx, value) {
    return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
  }
  exports2.addMergeToJSMap = addMergeToJSMap;
  exports2.isMergeKey = isMergeKey;
  exports2.merge = merge;
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS((exports2) => {
  var log = require_log();
  var merge = require_merge();
  var stringify = require_stringify();
  var identity = require_identity();
  var toJS = require_toJS();
  function addPairToJSMap(ctx, map, { key, value }) {
    if (identity.isNode(key) && key.addToJSMap)
      key.addToJSMap(ctx, map, value);
    else if (merge.isMergeKey(ctx, key))
      merge.addMergeToJSMap(ctx, map, value);
    else {
      const jsKey = toJS.toJS(key, "", ctx);
      if (map instanceof Map) {
        map.set(jsKey, toJS.toJS(value, jsKey, ctx));
      } else if (map instanceof Set) {
        map.add(jsKey);
      } else {
        const stringKey = stringifyKey(key, jsKey, ctx);
        const jsValue = toJS.toJS(value, stringKey, ctx);
        if (stringKey in map)
          Object.defineProperty(map, stringKey, {
            value: jsValue,
            writable: true,
            enumerable: true,
            configurable: true
          });
        else
          map[stringKey] = jsValue;
      }
    }
    return map;
  }
  function stringifyKey(key, jsKey, ctx) {
    if (jsKey === null)
      return "";
    if (typeof jsKey !== "object")
      return String(jsKey);
    if (identity.isNode(key) && ctx?.doc) {
      const strCtx = stringify.createStringifyContext(ctx.doc, {});
      strCtx.anchors = new Set;
      for (const node of ctx.anchors.keys())
        strCtx.anchors.add(node.anchor);
      strCtx.inFlow = true;
      strCtx.inStringifyKey = true;
      const strKey = key.toString(strCtx);
      if (!ctx.mapKeyWarned) {
        let jsonStr = JSON.stringify(strKey);
        if (jsonStr.length > 40)
          jsonStr = jsonStr.substring(0, 36) + '..."';
        log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
        ctx.mapKeyWarned = true;
      }
      return strKey;
    }
    return JSON.stringify(jsKey);
  }
  exports2.addPairToJSMap = addPairToJSMap;
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS((exports2) => {
  var createNode = require_createNode();
  var stringifyPair = require_stringifyPair();
  var addPairToJSMap = require_addPairToJSMap();
  var identity = require_identity();
  function createPair(key, value, ctx) {
    const k = createNode.createNode(key, undefined, ctx);
    const v = createNode.createNode(value, undefined, ctx);
    return new Pair(k, v);
  }

  class Pair {
    constructor(key, value = null) {
      Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
      this.key = key;
      this.value = value;
    }
    clone(schema) {
      let { key, value } = this;
      if (identity.isNode(key))
        key = key.clone(schema);
      if (identity.isNode(value))
        value = value.clone(schema);
      return new Pair(key, value);
    }
    toJSON(_, ctx) {
      const pair = ctx?.mapAsMap ? new Map : {};
      return addPairToJSMap.addPairToJSMap(ctx, pair, this);
    }
    toString(ctx, onComment, onChompKeep) {
      return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
    }
  }
  exports2.Pair = Pair;
  exports2.createPair = createPair;
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS((exports2) => {
  var identity = require_identity();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyCollection(collection, ctx, options) {
    const flow = ctx.inFlow ?? collection.flow;
    const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
    return stringify2(collection, ctx, options);
  }
  function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
    const { indent, options: { commentString } } = ctx;
    const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
    let chompKeep = false;
    const lines = [];
    for (let i = 0;i < items.length; ++i) {
      const item = items[i];
      let comment2 = null;
      if (identity.isNode(item)) {
        if (!chompKeep && item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
        if (item.comment)
          comment2 = item.comment;
      } else if (identity.isPair(item)) {
        const ik = identity.isNode(item.key) ? item.key : null;
        if (ik) {
          if (!chompKeep && ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
        }
      }
      chompKeep = false;
      let str2 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
      if (comment2)
        str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
      if (chompKeep && comment2)
        chompKeep = false;
      lines.push(blockItemPrefix + str2);
    }
    let str;
    if (lines.length === 0) {
      str = flowChars.start + flowChars.end;
    } else {
      str = lines[0];
      for (let i = 1;i < lines.length; ++i) {
        const line = lines[i];
        str += line ? `
${indent}${line}` : `
`;
      }
    }
    if (comment) {
      str += `
` + stringifyComment.indentComment(commentString(comment), indent);
      if (onComment)
        onComment();
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str;
  }
  function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
    const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
    itemIndent += indentStep;
    const itemCtx = Object.assign({}, ctx, {
      indent: itemIndent,
      inFlow: true,
      type: null
    });
    let reqNewline = false;
    let linesAtValue = 0;
    const lines = [];
    for (let i = 0;i < items.length; ++i) {
      const item = items[i];
      let comment = null;
      if (identity.isNode(item)) {
        if (item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, false);
        if (item.comment)
          comment = item.comment;
      } else if (identity.isPair(item)) {
        const ik = identity.isNode(item.key) ? item.key : null;
        if (ik) {
          if (ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, false);
          if (ik.comment)
            reqNewline = true;
        }
        const iv = identity.isNode(item.value) ? item.value : null;
        if (iv) {
          if (iv.comment)
            comment = iv.comment;
          if (iv.commentBefore)
            reqNewline = true;
        } else if (item.value == null && ik?.comment) {
          comment = ik.comment;
        }
      }
      if (comment)
        reqNewline = true;
      let str = stringify.stringify(item, itemCtx, () => comment = null);
      reqNewline || (reqNewline = lines.length > linesAtValue || str.includes(`
`));
      if (i < items.length - 1) {
        str += ",";
      } else if (ctx.options.trailingComma) {
        if (ctx.options.lineWidth > 0) {
          reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
        }
        if (reqNewline) {
          str += ",";
        }
      }
      if (comment)
        str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
      lines.push(str);
      linesAtValue = lines.length;
    }
    const { start, end } = flowChars;
    if (lines.length === 0) {
      return start + end;
    } else {
      if (!reqNewline) {
        const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
        reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
      }
      if (reqNewline) {
        let str = start;
        for (const line of lines)
          str += line ? `
${indentStep}${indent}${line}` : `
`;
        return `${str}
${indent}${end}`;
      } else {
        return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
      }
    }
  }
  function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
    if (comment && chompKeep)
      comment = comment.replace(/^\n+/, "");
    if (comment) {
      const ic = stringifyComment.indentComment(commentString(comment), indent);
      lines.push(ic.trimStart());
    }
  }
  exports2.stringifyCollection = stringifyCollection;
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS((exports2) => {
  var stringifyCollection = require_stringifyCollection();
  var addPairToJSMap = require_addPairToJSMap();
  var Collection = require_Collection();
  var identity = require_identity();
  var Pair = require_Pair();
  var Scalar = require_Scalar();
  function findPair(items, key) {
    const k = identity.isScalar(key) ? key.value : key;
    for (const it of items) {
      if (identity.isPair(it)) {
        if (it.key === key || it.key === k)
          return it;
        if (identity.isScalar(it.key) && it.key.value === k)
          return it;
      }
    }
    return;
  }

  class YAMLMap extends Collection.Collection {
    static get tagName() {
      return "tag:yaml.org,2002:map";
    }
    constructor(schema) {
      super(identity.MAP, schema);
      this.items = [];
    }
    static from(schema, obj, ctx) {
      const { keepUndefined, replacer } = ctx;
      const map = new this(schema);
      const add = (key, value) => {
        if (typeof replacer === "function")
          value = replacer.call(obj, key, value);
        else if (Array.isArray(replacer) && !replacer.includes(key))
          return;
        if (value !== undefined || keepUndefined)
          map.items.push(Pair.createPair(key, value, ctx));
      };
      if (obj instanceof Map) {
        for (const [key, value] of obj)
          add(key, value);
      } else if (obj && typeof obj === "object") {
        for (const key of Object.keys(obj))
          add(key, obj[key]);
      }
      if (typeof schema.sortMapEntries === "function") {
        map.items.sort(schema.sortMapEntries);
      }
      return map;
    }
    add(pair, overwrite) {
      let _pair;
      if (identity.isPair(pair))
        _pair = pair;
      else if (!pair || typeof pair !== "object" || !("key" in pair)) {
        _pair = new Pair.Pair(pair, pair?.value);
      } else
        _pair = new Pair.Pair(pair.key, pair.value);
      const prev = findPair(this.items, _pair.key);
      const sortEntries = this.schema?.sortMapEntries;
      if (prev) {
        if (!overwrite)
          throw new Error(`Key ${_pair.key} already set`);
        if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
          prev.value.value = _pair.value;
        else
          prev.value = _pair.value;
      } else if (sortEntries) {
        const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
        if (i === -1)
          this.items.push(_pair);
        else
          this.items.splice(i, 0, _pair);
      } else {
        this.items.push(_pair);
      }
    }
    delete(key) {
      const it = findPair(this.items, key);
      if (!it)
        return false;
      const del = this.items.splice(this.items.indexOf(it), 1);
      return del.length > 0;
    }
    get(key, keepScalar) {
      const it = findPair(this.items, key);
      const node = it?.value;
      return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? undefined;
    }
    has(key) {
      return !!findPair(this.items, key);
    }
    set(key, value) {
      this.add(new Pair.Pair(key, value), true);
    }
    toJSON(_, ctx, Type) {
      const map = Type ? new Type : ctx?.mapAsMap ? new Map : {};
      if (ctx?.onCreate)
        ctx.onCreate(map);
      for (const item of this.items)
        addPairToJSMap.addPairToJSMap(ctx, map, item);
      return map;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      for (const item of this.items) {
        if (!identity.isPair(item))
          throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
      }
      if (!ctx.allNullValues && this.hasAllNullValues(false))
        ctx = Object.assign({}, ctx, { allNullValues: true });
      return stringifyCollection.stringifyCollection(this, ctx, {
        blockItemPrefix: "",
        flowChars: { start: "{", end: "}" },
        itemIndent: ctx.indent || "",
        onChompKeep,
        onComment
      });
    }
  }
  exports2.YAMLMap = YAMLMap;
  exports2.findPair = findPair;
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS((exports2) => {
  var identity = require_identity();
  var YAMLMap = require_YAMLMap();
  var map = {
    collection: "map",
    default: true,
    nodeClass: YAMLMap.YAMLMap,
    tag: "tag:yaml.org,2002:map",
    resolve(map2, onError) {
      if (!identity.isMap(map2))
        onError("Expected a mapping for this tag");
      return map2;
    },
    createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
  };
  exports2.map = map;
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS((exports2) => {
  var createNode = require_createNode();
  var stringifyCollection = require_stringifyCollection();
  var Collection = require_Collection();
  var identity = require_identity();
  var Scalar = require_Scalar();
  var toJS = require_toJS();

  class YAMLSeq extends Collection.Collection {
    static get tagName() {
      return "tag:yaml.org,2002:seq";
    }
    constructor(schema) {
      super(identity.SEQ, schema);
      this.items = [];
    }
    add(value) {
      this.items.push(value);
    }
    delete(key) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        return false;
      const del = this.items.splice(idx, 1);
      return del.length > 0;
    }
    get(key, keepScalar) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        return;
      const it = this.items[idx];
      return !keepScalar && identity.isScalar(it) ? it.value : it;
    }
    has(key) {
      const idx = asItemIndex(key);
      return typeof idx === "number" && idx < this.items.length;
    }
    set(key, value) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        throw new Error(`Expected a valid index, not ${key}.`);
      const prev = this.items[idx];
      if (identity.isScalar(prev) && Scalar.isScalarValue(value))
        prev.value = value;
      else
        this.items[idx] = value;
    }
    toJSON(_, ctx) {
      const seq = [];
      if (ctx?.onCreate)
        ctx.onCreate(seq);
      let i = 0;
      for (const item of this.items)
        seq.push(toJS.toJS(item, String(i++), ctx));
      return seq;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      return stringifyCollection.stringifyCollection(this, ctx, {
        blockItemPrefix: "- ",
        flowChars: { start: "[", end: "]" },
        itemIndent: (ctx.indent || "") + "  ",
        onChompKeep,
        onComment
      });
    }
    static from(schema, obj, ctx) {
      const { replacer } = ctx;
      const seq = new this(schema);
      if (obj && Symbol.iterator in Object(obj)) {
        let i = 0;
        for (let it of obj) {
          if (typeof replacer === "function") {
            const key = obj instanceof Set ? it : String(i++);
            it = replacer.call(obj, key, it);
          }
          seq.items.push(createNode.createNode(it, undefined, ctx));
        }
      }
      return seq;
    }
  }
  function asItemIndex(key) {
    let idx = identity.isScalar(key) ? key.value : key;
    if (idx && typeof idx === "string")
      idx = Number(idx);
    return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
  }
  exports2.YAMLSeq = YAMLSeq;
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS((exports2) => {
  var identity = require_identity();
  var YAMLSeq = require_YAMLSeq();
  var seq = {
    collection: "seq",
    default: true,
    nodeClass: YAMLSeq.YAMLSeq,
    tag: "tag:yaml.org,2002:seq",
    resolve(seq2, onError) {
      if (!identity.isSeq(seq2))
        onError("Expected a sequence for this tag");
      return seq2;
    },
    createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
  };
  exports2.seq = seq;
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS((exports2) => {
  var stringifyString = require_stringifyString();
  var string = {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify(item, ctx, onComment, onChompKeep) {
      ctx = Object.assign({ actualString: true }, ctx);
      return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
    }
  };
  exports2.string = string;
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  var nullTag = {
    identify: (value) => value == null,
    createNode: () => new Scalar.Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^(?:~|[Nn]ull|NULL)?$/,
    resolve: () => new Scalar.Scalar(null),
    stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
  };
  exports2.nullTag = nullTag;
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  var boolTag = {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
    resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
    stringify({ source, value }, ctx) {
      if (source && boolTag.test.test(source)) {
        const sv = source[0] === "t" || source[0] === "T";
        if (value === sv)
          return source;
      }
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
  };
  exports2.boolTag = boolTag;
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS((exports2) => {
  function stringifyNumber({ format, minFractionDigits, tag, value }) {
    if (typeof value === "bigint")
      return String(value);
    const num = typeof value === "number" ? value : Number(value);
    if (!isFinite(num))
      return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
    let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
    if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
      let i = n.indexOf(".");
      if (i < 0) {
        i = n.length;
        n += ".";
      }
      let d = minFractionDigits - (n.length - i - 1);
      while (d-- > 0)
        n += "0";
    }
    return n;
  }
  exports2.stringifyNumber = stringifyNumber;
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  var stringifyNumber = require_stringifyNumber();
  var floatNaN = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber.stringifyNumber
  };
  var floatExp = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "EXP",
    test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
    resolve: (str) => parseFloat(str),
    stringify(node) {
      const num = Number(node.value);
      return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
    }
  };
  var float = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
    resolve(str) {
      const node = new Scalar.Scalar(parseFloat(str));
      const dot = str.indexOf(".");
      if (dot !== -1 && str[str.length - 1] === "0")
        node.minFractionDigits = str.length - dot - 1;
      return node;
    },
    stringify: stringifyNumber.stringifyNumber
  };
  exports2.float = float;
  exports2.floatExp = floatExp;
  exports2.floatNaN = floatNaN;
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS((exports2) => {
  var stringifyNumber = require_stringifyNumber();
  var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
  var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
  function intStringify(node, radix, prefix) {
    const { value } = node;
    if (intIdentify(value) && value >= 0)
      return prefix + value.toString(radix);
    return stringifyNumber.stringifyNumber(node);
  }
  var intOct = {
    identify: (value) => intIdentify(value) && value >= 0,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "OCT",
    test: /^0o[0-7]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
    stringify: (node) => intStringify(node, 8, "0o")
  };
  var int = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^[-+]?[0-9]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
    stringify: stringifyNumber.stringifyNumber
  };
  var intHex = {
    identify: (value) => intIdentify(value) && value >= 0,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "HEX",
    test: /^0x[0-9a-fA-F]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
    stringify: (node) => intStringify(node, 16, "0x")
  };
  exports2.int = int;
  exports2.intHex = intHex;
  exports2.intOct = intOct;
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS((exports2) => {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var bool = require_bool();
  var float = require_float();
  var int = require_int();
  var schema = [
    map.map,
    seq.seq,
    string.string,
    _null.nullTag,
    bool.boolTag,
    int.intOct,
    int.int,
    int.intHex,
    float.floatNaN,
    float.floatExp,
    float.float
  ];
  exports2.schema = schema;
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  var map = require_map();
  var seq = require_seq();
  function intIdentify(value) {
    return typeof value === "bigint" || Number.isInteger(value);
  }
  var stringifyJSON = ({ value }) => JSON.stringify(value);
  var jsonScalars = [
    {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify: stringifyJSON
    },
    {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^null$/,
      resolve: () => null,
      stringify: stringifyJSON
    },
    {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^true$|^false$/,
      resolve: (str) => str === "true",
      stringify: stringifyJSON
    },
    {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^-?(?:0|[1-9][0-9]*)$/,
      resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
      stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
    },
    {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
      resolve: (str) => parseFloat(str),
      stringify: stringifyJSON
    }
  ];
  var jsonError = {
    default: true,
    tag: "",
    test: /^/,
    resolve(str, onError) {
      onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
      return str;
    }
  };
  var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
  exports2.schema = schema;
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS((exports2) => {
  var node_buffer = require("buffer");
  var Scalar = require_Scalar();
  var stringifyString = require_stringifyString();
  var binary = {
    identify: (value) => value instanceof Uint8Array,
    default: false,
    tag: "tag:yaml.org,2002:binary",
    resolve(src, onError) {
      if (typeof node_buffer.Buffer === "function") {
        return node_buffer.Buffer.from(src, "base64");
      } else if (typeof atob === "function") {
        const str = atob(src.replace(/[\n\r]/g, ""));
        const buffer = new Uint8Array(str.length);
        for (let i = 0;i < str.length; ++i)
          buffer[i] = str.charCodeAt(i);
        return buffer;
      } else {
        onError("This environment does not support reading binary tags; either Buffer or atob is required");
        return src;
      }
    },
    stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
      if (!value)
        return "";
      const buf = value;
      let str;
      if (typeof node_buffer.Buffer === "function") {
        str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
      } else if (typeof btoa === "function") {
        let s = "";
        for (let i = 0;i < buf.length; ++i)
          s += String.fromCharCode(buf[i]);
        str = btoa(s);
      } else {
        throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
      }
      type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
        const n = Math.ceil(str.length / lineWidth);
        const lines = new Array(n);
        for (let i = 0, o = 0;i < n; ++i, o += lineWidth) {
          lines[i] = str.substr(o, lineWidth);
        }
        str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? `
` : " ");
      }
      return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
    }
  };
  exports2.binary = binary;
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS((exports2) => {
  var identity = require_identity();
  var Pair = require_Pair();
  var Scalar = require_Scalar();
  var YAMLSeq = require_YAMLSeq();
  function resolvePairs(seq, onError) {
    if (identity.isSeq(seq)) {
      for (let i = 0;i < seq.items.length; ++i) {
        let item = seq.items[i];
        if (identity.isPair(item))
          continue;
        else if (identity.isMap(item)) {
          if (item.items.length > 1)
            onError("Each pair must have its own sequence indicator");
          const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
          if (item.commentBefore)
            pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
          if (item.comment) {
            const cn = pair.value ?? pair.key;
            cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
          }
          item = pair;
        }
        seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
      }
    } else
      onError("Expected a sequence for this tag");
    return seq;
  }
  function createPairs(schema, iterable, ctx) {
    const { replacer } = ctx;
    const pairs2 = new YAMLSeq.YAMLSeq(schema);
    pairs2.tag = "tag:yaml.org,2002:pairs";
    let i = 0;
    if (iterable && Symbol.iterator in Object(iterable))
      for (let it of iterable) {
        if (typeof replacer === "function")
          it = replacer.call(iterable, String(i++), it);
        let key, value;
        if (Array.isArray(it)) {
          if (it.length === 2) {
            key = it[0];
            value = it[1];
          } else
            throw new TypeError(`Expected [key, value] tuple: ${it}`);
        } else if (it && it instanceof Object) {
          const keys = Object.keys(it);
          if (keys.length === 1) {
            key = keys[0];
            value = it[key];
          } else {
            throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
          }
        } else {
          key = it;
        }
        pairs2.items.push(Pair.createPair(key, value, ctx));
      }
    return pairs2;
  }
  var pairs = {
    collection: "seq",
    default: false,
    tag: "tag:yaml.org,2002:pairs",
    resolve: resolvePairs,
    createNode: createPairs
  };
  exports2.createPairs = createPairs;
  exports2.pairs = pairs;
  exports2.resolvePairs = resolvePairs;
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS((exports2) => {
  var identity = require_identity();
  var toJS = require_toJS();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var pairs = require_pairs();

  class YAMLOMap extends YAMLSeq.YAMLSeq {
    constructor() {
      super();
      this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
      this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
      this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
      this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
      this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
      this.tag = YAMLOMap.tag;
    }
    toJSON(_, ctx) {
      if (!ctx)
        return super.toJSON(_);
      const map = new Map;
      if (ctx?.onCreate)
        ctx.onCreate(map);
      for (const pair of this.items) {
        let key, value;
        if (identity.isPair(pair)) {
          key = toJS.toJS(pair.key, "", ctx);
          value = toJS.toJS(pair.value, key, ctx);
        } else {
          key = toJS.toJS(pair, "", ctx);
        }
        if (map.has(key))
          throw new Error("Ordered maps must not include duplicate keys");
        map.set(key, value);
      }
      return map;
    }
    static from(schema, iterable, ctx) {
      const pairs$1 = pairs.createPairs(schema, iterable, ctx);
      const omap2 = new this;
      omap2.items = pairs$1.items;
      return omap2;
    }
  }
  YAMLOMap.tag = "tag:yaml.org,2002:omap";
  var omap = {
    collection: "seq",
    identify: (value) => value instanceof Map,
    nodeClass: YAMLOMap,
    default: false,
    tag: "tag:yaml.org,2002:omap",
    resolve(seq, onError) {
      const pairs$1 = pairs.resolvePairs(seq, onError);
      const seenKeys = [];
      for (const { key } of pairs$1.items) {
        if (identity.isScalar(key)) {
          if (seenKeys.includes(key.value)) {
            onError(`Ordered maps must not include duplicate keys: ${key.value}`);
          } else {
            seenKeys.push(key.value);
          }
        }
      }
      return Object.assign(new YAMLOMap, pairs$1);
    },
    createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
  };
  exports2.YAMLOMap = YAMLOMap;
  exports2.omap = omap;
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  function boolStringify({ value, source }, ctx) {
    const boolObj = value ? trueTag : falseTag;
    if (source && boolObj.test.test(source))
      return source;
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
  var trueTag = {
    identify: (value) => value === true,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
    resolve: () => new Scalar.Scalar(true),
    stringify: boolStringify
  };
  var falseTag = {
    identify: (value) => value === false,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
    resolve: () => new Scalar.Scalar(false),
    stringify: boolStringify
  };
  exports2.falseTag = falseTag;
  exports2.trueTag = trueTag;
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  var stringifyNumber = require_stringifyNumber();
  var floatNaN = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber.stringifyNumber
  };
  var floatExp = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "EXP",
    test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
    resolve: (str) => parseFloat(str.replace(/_/g, "")),
    stringify(node) {
      const num = Number(node.value);
      return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
    }
  };
  var float = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
    resolve(str) {
      const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
      const dot = str.indexOf(".");
      if (dot !== -1) {
        const f = str.substring(dot + 1).replace(/_/g, "");
        if (f[f.length - 1] === "0")
          node.minFractionDigits = f.length;
      }
      return node;
    },
    stringify: stringifyNumber.stringifyNumber
  };
  exports2.float = float;
  exports2.floatExp = floatExp;
  exports2.floatNaN = floatNaN;
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS((exports2) => {
  var stringifyNumber = require_stringifyNumber();
  var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
  function intResolve(str, offset, radix, { intAsBigInt }) {
    const sign = str[0];
    if (sign === "-" || sign === "+")
      offset += 1;
    str = str.substring(offset).replace(/_/g, "");
    if (intAsBigInt) {
      switch (radix) {
        case 2:
          str = `0b${str}`;
          break;
        case 8:
          str = `0o${str}`;
          break;
        case 16:
          str = `0x${str}`;
          break;
      }
      const n2 = BigInt(str);
      return sign === "-" ? BigInt(-1) * n2 : n2;
    }
    const n = parseInt(str, radix);
    return sign === "-" ? -1 * n : n;
  }
  function intStringify(node, radix, prefix) {
    const { value } = node;
    if (intIdentify(value)) {
      const str = value.toString(radix);
      return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
    }
    return stringifyNumber.stringifyNumber(node);
  }
  var intBin = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "BIN",
    test: /^[-+]?0b[0-1_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
    stringify: (node) => intStringify(node, 2, "0b")
  };
  var intOct = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "OCT",
    test: /^[-+]?0[0-7_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
    stringify: (node) => intStringify(node, 8, "0")
  };
  var int = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^[-+]?[0-9][0-9_]*$/,
    resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
    stringify: stringifyNumber.stringifyNumber
  };
  var intHex = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "HEX",
    test: /^[-+]?0x[0-9a-fA-F_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
    stringify: (node) => intStringify(node, 16, "0x")
  };
  exports2.int = int;
  exports2.intBin = intBin;
  exports2.intHex = intHex;
  exports2.intOct = intOct;
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS((exports2) => {
  var identity = require_identity();
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();

  class YAMLSet extends YAMLMap.YAMLMap {
    constructor(schema) {
      super(schema);
      this.tag = YAMLSet.tag;
    }
    add(key) {
      let pair;
      if (identity.isPair(key))
        pair = key;
      else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
        pair = new Pair.Pair(key.key, null);
      else
        pair = new Pair.Pair(key, null);
      const prev = YAMLMap.findPair(this.items, pair.key);
      if (!prev)
        this.items.push(pair);
    }
    get(key, keepPair) {
      const pair = YAMLMap.findPair(this.items, key);
      return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
    }
    set(key, value) {
      if (typeof value !== "boolean")
        throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
      const prev = YAMLMap.findPair(this.items, key);
      if (prev && !value) {
        this.items.splice(this.items.indexOf(prev), 1);
      } else if (!prev && value) {
        this.items.push(new Pair.Pair(key));
      }
    }
    toJSON(_, ctx) {
      return super.toJSON(_, ctx, Set);
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      if (this.hasAllNullValues(true))
        return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
      else
        throw new Error("Set items must all have null values");
    }
    static from(schema, iterable, ctx) {
      const { replacer } = ctx;
      const set2 = new this(schema);
      if (iterable && Symbol.iterator in Object(iterable))
        for (let value of iterable) {
          if (typeof replacer === "function")
            value = replacer.call(iterable, value, value);
          set2.items.push(Pair.createPair(value, null, ctx));
        }
      return set2;
    }
  }
  YAMLSet.tag = "tag:yaml.org,2002:set";
  var set = {
    collection: "map",
    identify: (value) => value instanceof Set,
    nodeClass: YAMLSet,
    default: false,
    tag: "tag:yaml.org,2002:set",
    createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
    resolve(map, onError) {
      if (identity.isMap(map)) {
        if (map.hasAllNullValues(true))
          return Object.assign(new YAMLSet, map);
        else
          onError("Set items must all have null values");
      } else
        onError("Expected a mapping for this tag");
      return map;
    }
  };
  exports2.YAMLSet = YAMLSet;
  exports2.set = set;
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS((exports2) => {
  var stringifyNumber = require_stringifyNumber();
  function parseSexagesimal(str, asBigInt) {
    const sign = str[0];
    const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
    const num = (n) => asBigInt ? BigInt(n) : Number(n);
    const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
    return sign === "-" ? num(-1) * res : res;
  }
  function stringifySexagesimal(node) {
    let { value } = node;
    let num = (n) => n;
    if (typeof value === "bigint")
      num = (n) => BigInt(n);
    else if (isNaN(value) || !isFinite(value))
      return stringifyNumber.stringifyNumber(node);
    let sign = "";
    if (value < 0) {
      sign = "-";
      value *= num(-1);
    }
    const _60 = num(60);
    const parts = [value % _60];
    if (value < 60) {
      parts.unshift(0);
    } else {
      value = (value - parts[0]) / _60;
      parts.unshift(value % _60);
      if (value >= 60) {
        value = (value - parts[0]) / _60;
        parts.unshift(value);
      }
    }
    return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
  }
  var intTime = {
    identify: (value) => typeof value === "bigint" || Number.isInteger(value),
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "TIME",
    test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
    resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
    stringify: stringifySexagesimal
  };
  var floatTime = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "TIME",
    test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
    resolve: (str) => parseSexagesimal(str, false),
    stringify: stringifySexagesimal
  };
  var timestamp = {
    identify: (value) => value instanceof Date,
    default: true,
    tag: "tag:yaml.org,2002:timestamp",
    test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})" + "(?:" + "(?:t|T|[ \\t]+)" + "([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)" + "(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?" + ")?$"),
    resolve(str) {
      const match = str.match(timestamp.test);
      if (!match)
        throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
      const [, year, month, day, hour, minute, second] = match.map(Number);
      const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
      let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
      const tz = match[8];
      if (tz && tz !== "Z") {
        let d = parseSexagesimal(tz, false);
        if (Math.abs(d) < 30)
          d *= 60;
        date -= 60000 * d;
      }
      return new Date(date);
    },
    stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
  };
  exports2.floatTime = floatTime;
  exports2.intTime = intTime;
  exports2.timestamp = timestamp;
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS((exports2) => {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var binary = require_binary();
  var bool = require_bool2();
  var float = require_float2();
  var int = require_int2();
  var merge = require_merge();
  var omap = require_omap();
  var pairs = require_pairs();
  var set = require_set();
  var timestamp = require_timestamp();
  var schema = [
    map.map,
    seq.seq,
    string.string,
    _null.nullTag,
    bool.trueTag,
    bool.falseTag,
    int.intBin,
    int.intOct,
    int.int,
    int.intHex,
    float.floatNaN,
    float.floatExp,
    float.float,
    binary.binary,
    merge.merge,
    omap.omap,
    pairs.pairs,
    set.set,
    timestamp.intTime,
    timestamp.floatTime,
    timestamp.timestamp
  ];
  exports2.schema = schema;
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS((exports2) => {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var bool = require_bool();
  var float = require_float();
  var int = require_int();
  var schema = require_schema();
  var schema$1 = require_schema2();
  var binary = require_binary();
  var merge = require_merge();
  var omap = require_omap();
  var pairs = require_pairs();
  var schema$2 = require_schema3();
  var set = require_set();
  var timestamp = require_timestamp();
  var schemas = new Map([
    ["core", schema.schema],
    ["failsafe", [map.map, seq.seq, string.string]],
    ["json", schema$1.schema],
    ["yaml11", schema$2.schema],
    ["yaml-1.1", schema$2.schema]
  ]);
  var tagsByName = {
    binary: binary.binary,
    bool: bool.boolTag,
    float: float.float,
    floatExp: float.floatExp,
    floatNaN: float.floatNaN,
    floatTime: timestamp.floatTime,
    int: int.int,
    intHex: int.intHex,
    intOct: int.intOct,
    intTime: timestamp.intTime,
    map: map.map,
    merge: merge.merge,
    null: _null.nullTag,
    omap: omap.omap,
    pairs: pairs.pairs,
    seq: seq.seq,
    set: set.set,
    timestamp: timestamp.timestamp
  };
  var coreKnownTags = {
    "tag:yaml.org,2002:binary": binary.binary,
    "tag:yaml.org,2002:merge": merge.merge,
    "tag:yaml.org,2002:omap": omap.omap,
    "tag:yaml.org,2002:pairs": pairs.pairs,
    "tag:yaml.org,2002:set": set.set,
    "tag:yaml.org,2002:timestamp": timestamp.timestamp
  };
  function getTags(customTags, schemaName, addMergeTag) {
    const schemaTags = schemas.get(schemaName);
    if (schemaTags && !customTags) {
      return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
    }
    let tags = schemaTags;
    if (!tags) {
      if (Array.isArray(customTags))
        tags = [];
      else {
        const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
        throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
      }
    }
    if (Array.isArray(customTags)) {
      for (const tag of customTags)
        tags = tags.concat(tag);
    } else if (typeof customTags === "function") {
      tags = customTags(tags.slice());
    }
    if (addMergeTag)
      tags = tags.concat(merge.merge);
    return tags.reduce((tags2, tag) => {
      const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
      if (!tagObj) {
        const tagName = JSON.stringify(tag);
        const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
        throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
      }
      if (!tags2.includes(tagObj))
        tags2.push(tagObj);
      return tags2;
    }, []);
  }
  exports2.coreKnownTags = coreKnownTags;
  exports2.getTags = getTags;
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS((exports2) => {
  var identity = require_identity();
  var map = require_map();
  var seq = require_seq();
  var string = require_string();
  var tags = require_tags();
  var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;

  class Schema {
    constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
      this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
      this.name = typeof schema === "string" && schema || "core";
      this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
      this.tags = tags.getTags(customTags, this.name, merge);
      this.toStringOptions = toStringDefaults ?? null;
      Object.defineProperty(this, identity.MAP, { value: map.map });
      Object.defineProperty(this, identity.SCALAR, { value: string.string });
      Object.defineProperty(this, identity.SEQ, { value: seq.seq });
      this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
    }
    clone() {
      const copy = Object.create(Schema.prototype, Object.getOwnPropertyDescriptors(this));
      copy.tags = this.tags.slice();
      return copy;
    }
  }
  exports2.Schema = Schema;
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS((exports2) => {
  var identity = require_identity();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyDocument(doc, options) {
    const lines = [];
    let hasDirectives = options.directives === true;
    if (options.directives !== false && doc.directives) {
      const dir = doc.directives.toString(doc);
      if (dir) {
        lines.push(dir);
        hasDirectives = true;
      } else if (doc.directives.docStart)
        hasDirectives = true;
    }
    if (hasDirectives)
      lines.push("---");
    const ctx = stringify.createStringifyContext(doc, options);
    const { commentString } = ctx.options;
    if (doc.commentBefore) {
      if (lines.length !== 1)
        lines.unshift("");
      const cs = commentString(doc.commentBefore);
      lines.unshift(stringifyComment.indentComment(cs, ""));
    }
    let chompKeep = false;
    let contentComment = null;
    if (doc.contents) {
      if (identity.isNode(doc.contents)) {
        if (doc.contents.spaceBefore && hasDirectives)
          lines.push("");
        if (doc.contents.commentBefore) {
          const cs = commentString(doc.contents.commentBefore);
          lines.push(stringifyComment.indentComment(cs, ""));
        }
        ctx.forceBlockIndent = !!doc.comment;
        contentComment = doc.contents.comment;
      }
      const onChompKeep = contentComment ? undefined : () => chompKeep = true;
      let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
      if (contentComment)
        body += stringifyComment.lineComment(body, "", commentString(contentComment));
      if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
        lines[lines.length - 1] = `--- ${body}`;
      } else
        lines.push(body);
    } else {
      lines.push(stringify.stringify(doc.contents, ctx));
    }
    if (doc.directives?.docEnd) {
      if (doc.comment) {
        const cs = commentString(doc.comment);
        if (cs.includes(`
`)) {
          lines.push("...");
          lines.push(stringifyComment.indentComment(cs, ""));
        } else {
          lines.push(`... ${cs}`);
        }
      } else {
        lines.push("...");
      }
    } else {
      let dc = doc.comment;
      if (dc && chompKeep)
        dc = dc.replace(/^\n+/, "");
      if (dc) {
        if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
          lines.push("");
        lines.push(stringifyComment.indentComment(commentString(dc), ""));
      }
    }
    return lines.join(`
`) + `
`;
  }
  exports2.stringifyDocument = stringifyDocument;
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS((exports2) => {
  var Alias = require_Alias();
  var Collection = require_Collection();
  var identity = require_identity();
  var Pair = require_Pair();
  var toJS = require_toJS();
  var Schema = require_Schema();
  var stringifyDocument = require_stringifyDocument();
  var anchors = require_anchors();
  var applyReviver = require_applyReviver();
  var createNode = require_createNode();
  var directives = require_directives();

  class Document {
    constructor(value, replacer, options) {
      this.commentBefore = null;
      this.comment = null;
      this.errors = [];
      this.warnings = [];
      Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === undefined && replacer) {
        options = replacer;
        replacer = undefined;
      }
      const opt = Object.assign({
        intAsBigInt: false,
        keepSourceTokens: false,
        logLevel: "warn",
        prettyErrors: true,
        strict: true,
        stringKeys: false,
        uniqueKeys: true,
        version: "1.2"
      }, options);
      this.options = opt;
      let { version } = opt;
      if (options?._directives) {
        this.directives = options._directives.atDocument();
        if (this.directives.yaml.explicit)
          version = this.directives.yaml.version;
      } else
        this.directives = new directives.Directives({ version });
      this.setSchema(version, options);
      this.contents = value === undefined ? null : this.createNode(value, _replacer, options);
    }
    clone() {
      const copy = Object.create(Document.prototype, {
        [identity.NODE_TYPE]: { value: identity.DOC }
      });
      copy.commentBefore = this.commentBefore;
      copy.comment = this.comment;
      copy.errors = this.errors.slice();
      copy.warnings = this.warnings.slice();
      copy.options = Object.assign({}, this.options);
      if (this.directives)
        copy.directives = this.directives.clone();
      copy.schema = this.schema.clone();
      copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    add(value) {
      if (assertCollection(this.contents))
        this.contents.add(value);
    }
    addIn(path, value) {
      if (assertCollection(this.contents))
        this.contents.addIn(path, value);
    }
    createAlias(node, name) {
      if (!node.anchor) {
        const prev = anchors.anchorNames(this);
        node.anchor = !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
      }
      return new Alias.Alias(node.anchor);
    }
    createNode(value, replacer, options) {
      let _replacer = undefined;
      if (typeof replacer === "function") {
        value = replacer.call({ "": value }, "", value);
        _replacer = replacer;
      } else if (Array.isArray(replacer)) {
        const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
        const asStr = replacer.filter(keyToStr).map(String);
        if (asStr.length > 0)
          replacer = replacer.concat(asStr);
        _replacer = replacer;
      } else if (options === undefined && replacer) {
        options = replacer;
        replacer = undefined;
      }
      const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
      const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(this, anchorPrefix || "a");
      const ctx = {
        aliasDuplicateObjects: aliasDuplicateObjects ?? true,
        keepUndefined: keepUndefined ?? false,
        onAnchor,
        onTagObj,
        replacer: _replacer,
        schema: this.schema,
        sourceObjects
      };
      const node = createNode.createNode(value, tag, ctx);
      if (flow && identity.isCollection(node))
        node.flow = true;
      setAnchors();
      return node;
    }
    createPair(key, value, options = {}) {
      const k = this.createNode(key, null, options);
      const v = this.createNode(value, null, options);
      return new Pair.Pair(k, v);
    }
    delete(key) {
      return assertCollection(this.contents) ? this.contents.delete(key) : false;
    }
    deleteIn(path) {
      if (Collection.isEmptyPath(path)) {
        if (this.contents == null)
          return false;
        this.contents = null;
        return true;
      }
      return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
    }
    get(key, keepScalar) {
      return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : undefined;
    }
    getIn(path, keepScalar) {
      if (Collection.isEmptyPath(path))
        return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
      return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : undefined;
    }
    has(key) {
      return identity.isCollection(this.contents) ? this.contents.has(key) : false;
    }
    hasIn(path) {
      if (Collection.isEmptyPath(path))
        return this.contents !== undefined;
      return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
    }
    set(key, value) {
      if (this.contents == null) {
        this.contents = Collection.collectionFromPath(this.schema, [key], value);
      } else if (assertCollection(this.contents)) {
        this.contents.set(key, value);
      }
    }
    setIn(path, value) {
      if (Collection.isEmptyPath(path)) {
        this.contents = value;
      } else if (this.contents == null) {
        this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
      } else if (assertCollection(this.contents)) {
        this.contents.setIn(path, value);
      }
    }
    setSchema(version, options = {}) {
      if (typeof version === "number")
        version = String(version);
      let opt;
      switch (version) {
        case "1.1":
          if (this.directives)
            this.directives.yaml.version = "1.1";
          else
            this.directives = new directives.Directives({ version: "1.1" });
          opt = { resolveKnownTags: false, schema: "yaml-1.1" };
          break;
        case "1.2":
        case "next":
          if (this.directives)
            this.directives.yaml.version = version;
          else
            this.directives = new directives.Directives({ version });
          opt = { resolveKnownTags: true, schema: "core" };
          break;
        case null:
          if (this.directives)
            delete this.directives;
          opt = null;
          break;
        default: {
          const sv = JSON.stringify(version);
          throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
        }
      }
      if (options.schema instanceof Object)
        this.schema = options.schema;
      else if (opt)
        this.schema = new Schema.Schema(Object.assign(opt, options));
      else
        throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
    }
    toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      const ctx = {
        anchors: new Map,
        doc: this,
        keep: !json,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res: res2 } of ctx.anchors.values())
          onAnchor(res2, count);
      return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
    }
    toJSON(jsonArg, onAnchor) {
      return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
    }
    toString(options = {}) {
      if (this.errors.length > 0)
        throw new Error("Document with errors cannot be stringified");
      if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
        const s = JSON.stringify(options.indent);
        throw new Error(`"indent" option must be a positive integer, not ${s}`);
      }
      return stringifyDocument.stringifyDocument(this, options);
    }
  }
  function assertCollection(contents) {
    if (identity.isCollection(contents))
      return true;
    throw new Error("Expected a YAML collection as document contents");
  }
  exports2.Document = Document;
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS((exports2) => {
  class YAMLError extends Error {
    constructor(name, pos, code, message) {
      super();
      this.name = name;
      this.code = code;
      this.message = message;
      this.pos = pos;
    }
  }

  class YAMLParseError extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLParseError", pos, code, message);
    }
  }

  class YAMLWarning extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLWarning", pos, code, message);
    }
  }
  var prettifyError = (src, lc) => (error) => {
    if (error.pos[0] === -1)
      return;
    error.linePos = error.pos.map((pos) => lc.linePos(pos));
    const { line, col } = error.linePos[0];
    error.message += ` at line ${line}, column ${col}`;
    let ci = col - 1;
    let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
    if (ci >= 60 && lineStr.length > 80) {
      const trimStart = Math.min(ci - 39, lineStr.length - 79);
      lineStr = "…" + lineStr.substring(trimStart);
      ci -= trimStart - 1;
    }
    if (lineStr.length > 80)
      lineStr = lineStr.substring(0, 79) + "…";
    if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
      let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
      if (prev.length > 80)
        prev = prev.substring(0, 79) + `…
`;
      lineStr = prev + lineStr;
    }
    if (/[^ ]/.test(lineStr)) {
      let count = 1;
      const end = error.linePos[1];
      if (end?.line === line && end.col > col) {
        count = Math.max(1, Math.min(end.col - col, 80 - ci));
      }
      const pointer = " ".repeat(ci) + "^".repeat(count);
      error.message += `:

${lineStr}
${pointer}
`;
    }
  };
  exports2.YAMLError = YAMLError;
  exports2.YAMLParseError = YAMLParseError;
  exports2.YAMLWarning = YAMLWarning;
  exports2.prettifyError = prettifyError;
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS((exports2) => {
  function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
    let spaceBefore = false;
    let atNewline = startOnNewline;
    let hasSpace = startOnNewline;
    let comment = "";
    let commentSep = "";
    let hasNewline = false;
    let reqSpace = false;
    let tab = null;
    let anchor = null;
    let tag = null;
    let newlineAfterProp = null;
    let comma = null;
    let found = null;
    let start = null;
    for (const token of tokens) {
      if (reqSpace) {
        if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
          onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
        reqSpace = false;
      }
      if (tab) {
        if (atNewline && token.type !== "comment" && token.type !== "newline") {
          onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
        }
        tab = null;
      }
      switch (token.type) {
        case "space":
          if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("\t")) {
            tab = token;
          }
          hasSpace = true;
          break;
        case "comment": {
          if (!hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = token.source.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += commentSep + cb;
          commentSep = "";
          atNewline = false;
          break;
        }
        case "newline":
          if (atNewline) {
            if (comment)
              comment += token.source;
            else if (!found || indicator !== "seq-item-ind")
              spaceBefore = true;
          } else
            commentSep += token.source;
          atNewline = true;
          hasNewline = true;
          if (anchor || tag)
            newlineAfterProp = token;
          hasSpace = true;
          break;
        case "anchor":
          if (anchor)
            onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
          if (token.source.endsWith(":"))
            onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
          anchor = token;
          start ?? (start = token.offset);
          atNewline = false;
          hasSpace = false;
          reqSpace = true;
          break;
        case "tag": {
          if (tag)
            onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
          tag = token;
          start ?? (start = token.offset);
          atNewline = false;
          hasSpace = false;
          reqSpace = true;
          break;
        }
        case indicator:
          if (anchor || tag)
            onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
          if (found)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
          found = token;
          atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
          hasSpace = false;
          break;
        case "comma":
          if (flow) {
            if (comma)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
            comma = token;
            atNewline = false;
            hasSpace = false;
            break;
          }
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
          atNewline = false;
          hasSpace = false;
      }
    }
    const last = tokens[tokens.length - 1];
    const end = last ? last.offset + last.source.length : offset;
    if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
      onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
    }
    if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
      onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
    return {
      comma,
      found,
      spaceBefore,
      comment,
      hasNewline,
      anchor,
      tag,
      newlineAfterProp,
      end,
      start: start ?? end
    };
  }
  exports2.resolveProps = resolveProps;
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS((exports2) => {
  function containsNewline(key) {
    if (!key)
      return null;
    switch (key.type) {
      case "alias":
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        if (key.source.includes(`
`))
          return true;
        if (key.end) {
          for (const st of key.end)
            if (st.type === "newline")
              return true;
        }
        return false;
      case "flow-collection":
        for (const it of key.items) {
          for (const st of it.start)
            if (st.type === "newline")
              return true;
          if (it.sep) {
            for (const st of it.sep)
              if (st.type === "newline")
                return true;
          }
          if (containsNewline(it.key) || containsNewline(it.value))
            return true;
        }
        return false;
      default:
        return true;
    }
  }
  exports2.containsNewline = containsNewline;
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS((exports2) => {
  var utilContainsNewline = require_util_contains_newline();
  function flowIndentCheck(indent, fc, onError) {
    if (fc?.type === "flow-collection") {
      const end = fc.end[0];
      if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
        const msg = "Flow end indicator should be more indented than parent";
        onError(end, "BAD_INDENT", msg, true);
      }
    }
  }
  exports2.flowIndentCheck = flowIndentCheck;
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS((exports2) => {
  var identity = require_identity();
  function mapIncludes(ctx, items, search) {
    const { uniqueKeys } = ctx.options;
    if (uniqueKeys === false)
      return false;
    const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
    return items.some((pair) => isEqual(pair.key, search));
  }
  exports2.mapIncludes = mapIncludes;
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS((exports2) => {
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();
  var resolveProps = require_resolve_props();
  var utilContainsNewline = require_util_contains_newline();
  var utilFlowIndentCheck = require_util_flow_indent_check();
  var utilMapIncludes = require_util_map_includes();
  var startColMsg = "All mapping items must start at the same column";
  function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
    const map = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    let offset = bm.offset;
    let commentEnd = null;
    for (const collItem of bm.items) {
      const { start, key, sep, value } = collItem;
      const keyProps = resolveProps.resolveProps(start, {
        indicator: "explicit-key-ind",
        next: key ?? sep?.[0],
        offset,
        onError,
        parentIndent: bm.indent,
        startOnNewline: true
      });
      const implicitKey = !keyProps.found;
      if (implicitKey) {
        if (key) {
          if (key.type === "block-seq")
            onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
          else if ("indent" in key && key.indent !== bm.indent)
            onError(offset, "BAD_INDENT", startColMsg);
        }
        if (!keyProps.anchor && !keyProps.tag && !sep) {
          commentEnd = keyProps.end;
          if (keyProps.comment) {
            if (map.comment)
              map.comment += `
` + keyProps.comment;
            else
              map.comment = keyProps.comment;
          }
          continue;
        }
        if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
          onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
        }
      } else if (keyProps.found?.indent !== bm.indent) {
        onError(offset, "BAD_INDENT", startColMsg);
      }
      ctx.atKey = true;
      const keyStart = keyProps.end;
      const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
      if (ctx.schema.compat)
        utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
      ctx.atKey = false;
      if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
        onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
      const valueProps = resolveProps.resolveProps(sep ?? [], {
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: bm.indent,
        startOnNewline: !key || key.type === "block-scalar"
      });
      offset = valueProps.end;
      if (valueProps.found) {
        if (implicitKey) {
          if (value?.type === "block-map" && !valueProps.hasNewline)
            onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
          if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
            onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
        }
        const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
        offset = valueNode.range[2];
        const pair = new Pair.Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map.items.push(pair);
      } else {
        if (implicitKey)
          onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
        if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += `
` + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair.Pair(keyNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map.items.push(pair);
      }
    }
    if (commentEnd && commentEnd < offset)
      onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
    map.range = [bm.offset, offset, commentEnd ?? offset];
    return map;
  }
  exports2.resolveBlockMap = resolveBlockMap;
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS((exports2) => {
  var YAMLSeq = require_YAMLSeq();
  var resolveProps = require_resolve_props();
  var utilFlowIndentCheck = require_util_flow_indent_check();
  function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
    const seq = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = bs.offset;
    let commentEnd = null;
    for (const { start, value } of bs.items) {
      const props = resolveProps.resolveProps(start, {
        indicator: "seq-item-ind",
        next: value,
        offset,
        onError,
        parentIndent: bs.indent,
        startOnNewline: true
      });
      if (!props.found) {
        if (props.anchor || props.tag || value) {
          if (value?.type === "block-seq")
            onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
          else
            onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
        } else {
          commentEnd = props.end;
          if (props.comment)
            seq.comment = props.comment;
          continue;
        }
      }
      const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
      if (ctx.schema.compat)
        utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
      offset = node.range[2];
      seq.items.push(node);
    }
    seq.range = [bs.offset, offset, commentEnd ?? offset];
    return seq;
  }
  exports2.resolveBlockSeq = resolveBlockSeq;
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS((exports2) => {
  function resolveEnd(end, offset, reqSpace, onError) {
    let comment = "";
    if (end) {
      let hasSpace = false;
      let sep = "";
      for (const token of end) {
        const { source, type } = token;
        switch (type) {
          case "space":
            hasSpace = true;
            break;
          case "comment": {
            if (reqSpace && !hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += sep + cb;
            sep = "";
            break;
          }
          case "newline":
            if (comment)
              sep += source;
            hasSpace = true;
            break;
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
        }
        offset += source.length;
      }
    }
    return { comment, offset };
  }
  exports2.resolveEnd = resolveEnd;
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS((exports2) => {
  var identity = require_identity();
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var resolveEnd = require_resolve_end();
  var resolveProps = require_resolve_props();
  var utilContainsNewline = require_util_contains_newline();
  var utilMapIncludes = require_util_map_includes();
  var blockMsg = "Block collections are not allowed within flow collections";
  var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
  function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
    const isMap = fc.start.source === "{";
    const fcName = isMap ? "flow map" : "flow sequence";
    const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
    const coll = new NodeClass(ctx.schema);
    coll.flow = true;
    const atRoot = ctx.atRoot;
    if (atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = fc.offset + fc.start.source.length;
    for (let i = 0;i < fc.items.length; ++i) {
      const collItem = fc.items[i];
      const { start, key, sep, value } = collItem;
      const props = resolveProps.resolveProps(start, {
        flow: fcName,
        indicator: "explicit-key-ind",
        next: key ?? sep?.[0],
        offset,
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (!props.found) {
        if (!props.anchor && !props.tag && !sep && !value) {
          if (i === 0 && props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
          else if (i < fc.items.length - 1)
            onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
          if (props.comment) {
            if (coll.comment)
              coll.comment += `
` + props.comment;
            else
              coll.comment = props.comment;
          }
          offset = props.end;
          continue;
        }
        if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
          onError(key, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
      }
      if (i === 0) {
        if (props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
      } else {
        if (!props.comma)
          onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
        if (props.comment) {
          let prevItemComment = "";
          loop:
            for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
          if (prevItemComment) {
            let prev = coll.items[coll.items.length - 1];
            if (identity.isPair(prev))
              prev = prev.value ?? prev.key;
            if (prev.comment)
              prev.comment += `
` + prevItemComment;
            else
              prev.comment = prevItemComment;
            props.comment = props.comment.substring(prevItemComment.length + 1);
          }
        }
      }
      if (!isMap && !sep && !props.found) {
        const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
        coll.items.push(valueNode);
        offset = valueNode.range[2];
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else {
        ctx.atKey = true;
        const keyStart = props.end;
        const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
        if (isBlock(key))
          onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
        ctx.atKey = false;
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          flow: fcName,
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (valueProps.found) {
          if (!isMap && !props.found && ctx.options.strict) {
            if (sep)
              for (const st of sep) {
                if (st === valueProps.found)
                  break;
                if (st.type === "newline") {
                  onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                  break;
                }
              }
            if (props.start < valueProps.found.offset - 1024)
              onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
          }
        } else if (value) {
          if ("source" in value && value.source?.[0] === ":")
            onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
          else
            onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
        }
        const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
        if (valueNode) {
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += `
` + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair.Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        if (isMap) {
          const map = coll;
          if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
            onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
          map.items.push(pair);
        } else {
          const map = new YAMLMap.YAMLMap(ctx.schema);
          map.flow = true;
          map.items.push(pair);
          const endRange = (valueNode ?? keyNode).range;
          map.range = [keyNode.range[0], endRange[1], endRange[2]];
          coll.items.push(map);
        }
        offset = valueNode ? valueNode.range[2] : valueProps.end;
      }
    }
    const expectedEnd = isMap ? "}" : "]";
    const [ce, ...ee] = fc.end;
    let cePos = offset;
    if (ce?.source === expectedEnd)
      cePos = ce.offset + ce.source.length;
    else {
      const name = fcName[0].toUpperCase() + fcName.substring(1);
      const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
      onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
      if (ce && ce.source.length !== 1)
        ee.unshift(ce);
    }
    if (ee.length > 0) {
      const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
      if (end.comment) {
        if (coll.comment)
          coll.comment += `
` + end.comment;
        else
          coll.comment = end.comment;
      }
      coll.range = [fc.offset, cePos, end.offset];
    } else {
      coll.range = [fc.offset, cePos, cePos];
    }
    return coll;
  }
  exports2.resolveFlowCollection = resolveFlowCollection;
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS((exports2) => {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var resolveBlockMap = require_resolve_block_map();
  var resolveBlockSeq = require_resolve_block_seq();
  var resolveFlowCollection = require_resolve_flow_collection();
  function resolveCollection(CN, ctx, token, onError, tagName, tag) {
    const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
    const Coll = coll.constructor;
    if (tagName === "!" || tagName === Coll.tagName) {
      coll.tag = Coll.tagName;
      return coll;
    }
    if (tagName)
      coll.tag = tagName;
    return coll;
  }
  function composeCollection(CN, ctx, token, props, onError) {
    const tagToken = props.tag;
    const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
    if (token.type === "block-seq") {
      const { anchor, newlineAfterProp: nl } = props;
      const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
      if (lastProp && (!nl || nl.offset < lastProp.offset)) {
        const message = "Missing newline after block sequence props";
        onError(lastProp, "MISSING_CHAR", message);
      }
    }
    const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
    if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
      return resolveCollection(CN, ctx, token, onError, tagName);
    }
    let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
    if (!tag) {
      const kt = ctx.schema.knownTags[tagName];
      if (kt?.collection === expType) {
        ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
        tag = kt;
      } else {
        if (kt) {
          onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
        } else {
          onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
        }
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
    }
    const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
    const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
    const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
    node.range = coll.range;
    node.tag = tagName;
    if (tag?.format)
      node.format = tag.format;
    return node;
  }
  exports2.composeCollection = composeCollection;
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  function resolveBlockScalar(ctx, scalar, onError) {
    const start = scalar.offset;
    const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
    if (!header)
      return { value: "", type: null, comment: "", range: [start, start, start] };
    const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
    const lines = scalar.source ? splitLines(scalar.source) : [];
    let chompStart = lines.length;
    for (let i = lines.length - 1;i >= 0; --i) {
      const content = lines[i][1];
      if (content === "" || content === "\r")
        chompStart = i;
      else
        break;
    }
    if (chompStart === 0) {
      const value2 = header.chomp === "+" && lines.length > 0 ? `
`.repeat(Math.max(1, lines.length - 1)) : "";
      let end2 = start + header.length;
      if (scalar.source)
        end2 += scalar.source.length;
      return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
    }
    let trimIndent = scalar.indent + header.indent;
    let offset = scalar.offset + header.length;
    let contentStart = 0;
    for (let i = 0;i < chompStart; ++i) {
      const [indent, content] = lines[i];
      if (content === "" || content === "\r") {
        if (header.indent === 0 && indent.length > trimIndent)
          trimIndent = indent.length;
      } else {
        if (indent.length < trimIndent) {
          const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
          onError(offset + indent.length, "MISSING_CHAR", message);
        }
        if (header.indent === 0)
          trimIndent = indent.length;
        contentStart = i;
        if (trimIndent === 0 && !ctx.atRoot) {
          const message = "Block scalar values in collections must be indented";
          onError(offset, "BAD_INDENT", message);
        }
        break;
      }
      offset += indent.length + content.length + 1;
    }
    for (let i = lines.length - 1;i >= chompStart; --i) {
      if (lines[i][0].length > trimIndent)
        chompStart = i + 1;
    }
    let value = "";
    let sep = "";
    let prevMoreIndented = false;
    for (let i = 0;i < contentStart; ++i)
      value += lines[i][0].slice(trimIndent) + `
`;
    for (let i = contentStart;i < chompStart; ++i) {
      let [indent, content] = lines[i];
      offset += indent.length + content.length + 1;
      const crlf = content[content.length - 1] === "\r";
      if (crlf)
        content = content.slice(0, -1);
      if (content && indent.length < trimIndent) {
        const src = header.indent ? "explicit indentation indicator" : "first line";
        const message = `Block scalar lines must not be less indented than their ${src}`;
        onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
        indent = "";
      }
      if (type === Scalar.Scalar.BLOCK_LITERAL) {
        value += sep + indent.slice(trimIndent) + content;
        sep = `
`;
      } else if (indent.length > trimIndent || content[0] === "\t") {
        if (sep === " ")
          sep = `
`;
        else if (!prevMoreIndented && sep === `
`)
          sep = `

`;
        value += sep + indent.slice(trimIndent) + content;
        sep = `
`;
        prevMoreIndented = true;
      } else if (content === "") {
        if (sep === `
`)
          value += `
`;
        else
          sep = `
`;
      } else {
        value += sep + content;
        sep = " ";
        prevMoreIndented = false;
      }
    }
    switch (header.chomp) {
      case "-":
        break;
      case "+":
        for (let i = chompStart;i < lines.length; ++i)
          value += `
` + lines[i][0].slice(trimIndent);
        if (value[value.length - 1] !== `
`)
          value += `
`;
        break;
      default:
        value += `
`;
    }
    const end = start + header.length + scalar.source.length;
    return { value, type, comment: header.comment, range: [start, end, end] };
  }
  function parseBlockScalarHeader({ offset, props }, strict, onError) {
    if (props[0].type !== "block-scalar-header") {
      onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
      return null;
    }
    const { source } = props[0];
    const mode = source[0];
    let indent = 0;
    let chomp = "";
    let error = -1;
    for (let i = 1;i < source.length; ++i) {
      const ch = source[i];
      if (!chomp && (ch === "-" || ch === "+"))
        chomp = ch;
      else {
        const n = Number(ch);
        if (!indent && n)
          indent = n;
        else if (error === -1)
          error = offset + i;
      }
    }
    if (error !== -1)
      onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
    let hasSpace = false;
    let comment = "";
    let length = source.length;
    for (let i = 1;i < props.length; ++i) {
      const token = props[i];
      switch (token.type) {
        case "space":
          hasSpace = true;
        case "newline":
          length += token.source.length;
          break;
        case "comment":
          if (strict && !hasSpace) {
            const message = "Comments must be separated from other tokens by white space characters";
            onError(token, "MISSING_CHAR", message);
          }
          length += token.source.length;
          comment = token.source.substring(1);
          break;
        case "error":
          onError(token, "UNEXPECTED_TOKEN", token.message);
          length += token.source.length;
          break;
        default: {
          const message = `Unexpected token in block scalar header: ${token.type}`;
          onError(token, "UNEXPECTED_TOKEN", message);
          const ts = token.source;
          if (ts && typeof ts === "string")
            length += ts.length;
        }
      }
    }
    return { mode, indent, chomp, comment, length };
  }
  function splitLines(source) {
    const split = source.split(/\n( *)/);
    const first = split[0];
    const m = first.match(/^( *)/);
    const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
    const lines = [line0];
    for (let i = 1;i < split.length; i += 2)
      lines.push([split[i], split[i + 1]]);
    return lines;
  }
  exports2.resolveBlockScalar = resolveBlockScalar;
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS((exports2) => {
  var Scalar = require_Scalar();
  var resolveEnd = require_resolve_end();
  function resolveFlowScalar(scalar, strict, onError) {
    const { offset, type, source, end } = scalar;
    let _type;
    let value;
    const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
    switch (type) {
      case "scalar":
        _type = Scalar.Scalar.PLAIN;
        value = plainValue(source, _onError);
        break;
      case "single-quoted-scalar":
        _type = Scalar.Scalar.QUOTE_SINGLE;
        value = singleQuotedValue(source, _onError);
        break;
      case "double-quoted-scalar":
        _type = Scalar.Scalar.QUOTE_DOUBLE;
        value = doubleQuotedValue(source, _onError);
        break;
      default:
        onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
        return {
          value: "",
          type: null,
          comment: "",
          range: [offset, offset + source.length, offset + source.length]
        };
    }
    const valueEnd = offset + source.length;
    const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
    return {
      value,
      type: _type,
      comment: re.comment,
      range: [offset, valueEnd, re.offset]
    };
  }
  function plainValue(source, onError) {
    let badChar = "";
    switch (source[0]) {
      case "\t":
        badChar = "a tab character";
        break;
      case ",":
        badChar = "flow indicator character ,";
        break;
      case "%":
        badChar = "directive indicator character %";
        break;
      case "|":
      case ">": {
        badChar = `block scalar indicator ${source[0]}`;
        break;
      }
      case "@":
      case "`": {
        badChar = `reserved character ${source[0]}`;
        break;
      }
    }
    if (badChar)
      onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
    return unfoldLines(source);
  }
  function singleQuotedValue(source, onError) {
    if (source[source.length - 1] !== "'" || source.length === 1)
      onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
    return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
  }
  function unfoldLines(source) {
    const line = /(.*?)\r?\n/sy;
    let match = line.exec(source);
    if (!match)
      return source;
    let trimEnd, trimBoth;
    try {
      trimEnd = new RegExp("(?<![ \t])[ \t]+$");
      trimBoth = new RegExp("^[ \t]+|(?<![ \t])[ \t]+$", "g");
    } catch {
      trimEnd = /[ \t]+$/;
      trimBoth = /^[ \t]+|[ \t]+$/g;
    }
    let res = match[1].replace(trimEnd, "");
    let sep = " ";
    let pos = line.lastIndex;
    while (match = line.exec(source)) {
      const lm = match[1].replace(trimBoth, "");
      if (lm === "") {
        if (sep === `
`)
          res += sep;
        else
          sep = `
`;
      } else {
        res += sep + lm;
        sep = " ";
      }
      pos = line.lastIndex;
    }
    const last = /[ \t]*(.*)/sy;
    last.lastIndex = pos;
    match = last.exec(source);
    return res + sep + (match?.[1] ?? "");
  }
  function doubleQuotedValue(source, onError) {
    let res = "";
    for (let i = 1;i < source.length - 1; ++i) {
      const ch = source[i];
      if (ch === "\r" && source[i + 1] === `
`)
        continue;
      if (ch === `
`) {
        const { fold, offset } = foldNewline(source, i);
        res += fold;
        i = offset;
      } else if (ch === "\\") {
        let next = source[++i];
        const cc = escapeCodes[next];
        if (cc)
          res += cc;
        else if (next === `
`) {
          next = source[i + 1];
          while (next === " " || next === "\t")
            next = source[++i + 1];
        } else if (next === "\r" && source[i + 1] === `
`) {
          next = source[++i + 1];
          while (next === " " || next === "\t")
            next = source[++i + 1];
        } else if (next === "x" || next === "u" || next === "U") {
          const length = next === "x" ? 2 : next === "u" ? 4 : 8;
          res += parseCharCode(source, i + 1, length, onError);
          i += length;
        } else {
          const raw = source.substr(i - 1, 2);
          onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
          res += raw;
        }
      } else if (ch === " " || ch === "\t") {
        const wsStart = i;
        let next = source[i + 1];
        while (next === " " || next === "\t")
          next = source[++i + 1];
        if (next !== `
` && !(next === "\r" && source[i + 2] === `
`))
          res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
      } else {
        res += ch;
      }
    }
    if (source[source.length - 1] !== '"' || source.length === 1)
      onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
    return res;
  }
  function foldNewline(source, offset) {
    let fold = "";
    let ch = source[offset + 1];
    while (ch === " " || ch === "\t" || ch === `
` || ch === "\r") {
      if (ch === "\r" && source[offset + 2] !== `
`)
        break;
      if (ch === `
`)
        fold += `
`;
      offset += 1;
      ch = source[offset + 1];
    }
    if (!fold)
      fold = " ";
    return { fold, offset };
  }
  var escapeCodes = {
    "0": "\x00",
    a: "\x07",
    b: "\b",
    e: "\x1B",
    f: "\f",
    n: `
`,
    r: "\r",
    t: "\t",
    v: "\v",
    N: "",
    _: " ",
    L: "\u2028",
    P: "\u2029",
    " ": " ",
    '"': '"',
    "/": "/",
    "\\": "\\",
    "\t": "\t"
  };
  function parseCharCode(source, offset, length, onError) {
    const cc = source.substr(offset, length);
    const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
    const code = ok ? parseInt(cc, 16) : NaN;
    try {
      return String.fromCodePoint(code);
    } catch {
      const raw = source.substr(offset - 2, length + 2);
      onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
      return raw;
    }
  }
  exports2.resolveFlowScalar = resolveFlowScalar;
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS((exports2) => {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var resolveBlockScalar = require_resolve_block_scalar();
  var resolveFlowScalar = require_resolve_flow_scalar();
  function composeScalar(ctx, token, tagToken, onError) {
    const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
    const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
    let tag;
    if (ctx.options.stringKeys && ctx.atKey) {
      tag = ctx.schema[identity.SCALAR];
    } else if (tagName)
      tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
    else if (token.type === "scalar")
      tag = findScalarTagByTest(ctx, value, token, onError);
    else
      tag = ctx.schema[identity.SCALAR];
    let scalar;
    try {
      const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
      scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
      scalar = new Scalar.Scalar(value);
    }
    scalar.range = range;
    scalar.source = value;
    if (type)
      scalar.type = type;
    if (tagName)
      scalar.tag = tagName;
    if (tag.format)
      scalar.format = tag.format;
    if (comment)
      scalar.comment = comment;
    return scalar;
  }
  function findScalarTagByName(schema, value, tagName, tagToken, onError) {
    if (tagName === "!")
      return schema[identity.SCALAR];
    const matchWithTest = [];
    for (const tag of schema.tags) {
      if (!tag.collection && tag.tag === tagName) {
        if (tag.default && tag.test)
          matchWithTest.push(tag);
        else
          return tag;
      }
    }
    for (const tag of matchWithTest)
      if (tag.test?.test(value))
        return tag;
    const kt = schema.knownTags[tagName];
    if (kt && !kt.collection) {
      schema.tags.push(Object.assign({}, kt, { default: false, test: undefined }));
      return kt;
    }
    onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
    return schema[identity.SCALAR];
  }
  function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
    const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
    if (schema.compat) {
      const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
      if (tag.tag !== compat.tag) {
        const ts = directives.tagString(tag.tag);
        const cs = directives.tagString(compat.tag);
        const msg = `Value may be parsed as either ${ts} or ${cs}`;
        onError(token, "TAG_RESOLVE_FAILED", msg, true);
      }
    }
    return tag;
  }
  exports2.composeScalar = composeScalar;
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS((exports2) => {
  function emptyScalarPosition(offset, before, pos) {
    if (before) {
      pos ?? (pos = before.length);
      for (let i = pos - 1;i >= 0; --i) {
        let st = before[i];
        switch (st.type) {
          case "space":
          case "comment":
          case "newline":
            offset -= st.source.length;
            continue;
        }
        st = before[++i];
        while (st?.type === "space") {
          offset += st.source.length;
          st = before[++i];
        }
        break;
      }
    }
    return offset;
  }
  exports2.emptyScalarPosition = emptyScalarPosition;
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS((exports2) => {
  var Alias = require_Alias();
  var identity = require_identity();
  var composeCollection = require_compose_collection();
  var composeScalar = require_compose_scalar();
  var resolveEnd = require_resolve_end();
  var utilEmptyScalarPosition = require_util_empty_scalar_position();
  var CN = { composeNode, composeEmptyNode };
  function composeNode(ctx, token, props, onError) {
    const atKey = ctx.atKey;
    const { spaceBefore, comment, anchor, tag } = props;
    let node;
    let isSrcToken = true;
    switch (token.type) {
      case "alias":
        node = composeAlias(ctx, token, onError);
        if (anchor || tag)
          onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
        break;
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
      case "block-scalar":
        node = composeScalar.composeScalar(ctx, token, tag, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
        break;
      case "block-map":
      case "block-seq":
      case "flow-collection":
        try {
          node = composeCollection.composeCollection(CN, ctx, token, props, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          onError(token, "RESOURCE_EXHAUSTION", message);
        }
        break;
      default: {
        const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
        onError(token, "UNEXPECTED_TOKEN", message);
        isSrcToken = false;
      }
    }
    node ?? (node = composeEmptyNode(ctx, token.offset, undefined, null, props, onError));
    if (anchor && node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
      const msg = "With stringKeys, all keys must be strings";
      onError(tag ?? token, "NON_STRING_KEY", msg);
    }
    if (spaceBefore)
      node.spaceBefore = true;
    if (comment) {
      if (token.type === "scalar" && token.source === "")
        node.comment = comment;
      else
        node.commentBefore = comment;
    }
    if (ctx.options.keepSourceTokens && isSrcToken)
      node.srcToken = token;
    return node;
  }
  function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
    const token = {
      type: "scalar",
      offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
      indent: -1,
      source: ""
    };
    const node = composeScalar.composeScalar(ctx, token, tag, onError);
    if (anchor) {
      node.anchor = anchor.source.substring(1);
      if (node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    }
    if (spaceBefore)
      node.spaceBefore = true;
    if (comment) {
      node.comment = comment;
      node.range[2] = end;
    }
    return node;
  }
  function composeAlias({ options }, { offset, source, end }, onError) {
    const alias = new Alias.Alias(source.substring(1));
    if (alias.source === "")
      onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
    if (alias.source.endsWith(":"))
      onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
    const valueEnd = offset + source.length;
    const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
    alias.range = [offset, valueEnd, re.offset];
    if (re.comment)
      alias.comment = re.comment;
    return alias;
  }
  exports2.composeEmptyNode = composeEmptyNode;
  exports2.composeNode = composeNode;
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS((exports2) => {
  var Document = require_Document();
  var composeNode = require_compose_node();
  var resolveEnd = require_resolve_end();
  var resolveProps = require_resolve_props();
  function composeDoc(options, directives, { offset, start, value, end }, onError) {
    const opts = Object.assign({ _directives: directives }, options);
    const doc = new Document.Document(undefined, opts);
    const ctx = {
      atKey: false,
      atRoot: true,
      directives: doc.directives,
      options: doc.options,
      schema: doc.schema
    };
    const props = resolveProps.resolveProps(start, {
      indicator: "doc-start",
      next: value ?? end?.[0],
      offset,
      onError,
      parentIndent: 0,
      startOnNewline: true
    });
    if (props.found) {
      doc.directives.docStart = true;
      if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
        onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
    }
    doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
    const contentEnd = doc.contents.range[2];
    const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
    if (re.comment)
      doc.comment = re.comment;
    doc.range = [offset, contentEnd, re.offset];
    return doc;
  }
  exports2.composeDoc = composeDoc;
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS((exports2) => {
  var node_process = require("process");
  var directives = require_directives();
  var Document = require_Document();
  var errors = require_errors();
  var identity = require_identity();
  var composeDoc = require_compose_doc();
  var resolveEnd = require_resolve_end();
  function getErrorPos(src) {
    if (typeof src === "number")
      return [src, src + 1];
    if (Array.isArray(src))
      return src.length === 2 ? src : [src[0], src[1]];
    const { offset, source } = src;
    return [offset, offset + (typeof source === "string" ? source.length : 1)];
  }
  function parsePrelude(prelude) {
    let comment = "";
    let atComment = false;
    let afterEmptyLine = false;
    for (let i = 0;i < prelude.length; ++i) {
      const source = prelude[i];
      switch (source[0]) {
        case "#":
          comment += (comment === "" ? "" : afterEmptyLine ? `

` : `
`) + (source.substring(1) || " ");
          atComment = true;
          afterEmptyLine = false;
          break;
        case "%":
          if (prelude[i + 1]?.[0] !== "#")
            i += 1;
          atComment = false;
          break;
        default:
          if (!atComment)
            afterEmptyLine = true;
          atComment = false;
      }
    }
    return { comment, afterEmptyLine };
  }

  class Composer {
    constructor(options = {}) {
      this.doc = null;
      this.atDirectives = false;
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
      this.onError = (source, code, message, warning) => {
        const pos = getErrorPos(source);
        if (warning)
          this.warnings.push(new errors.YAMLWarning(pos, code, message));
        else
          this.errors.push(new errors.YAMLParseError(pos, code, message));
      };
      this.directives = new directives.Directives({ version: options.version || "1.2" });
      this.options = options;
    }
    decorate(doc, afterDoc) {
      const { comment, afterEmptyLine } = parsePrelude(this.prelude);
      if (comment) {
        const dc = doc.contents;
        if (afterDoc) {
          doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
        } else if (afterEmptyLine || doc.directives.docStart || !dc) {
          doc.commentBefore = comment;
        } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
          let it = dc.items[0];
          if (identity.isPair(it))
            it = it.key;
          const cb = it.commentBefore;
          it.commentBefore = cb ? `${comment}
${cb}` : comment;
        } else {
          const cb = dc.commentBefore;
          dc.commentBefore = cb ? `${comment}
${cb}` : comment;
        }
      }
      if (afterDoc) {
        for (let i = 0;i < this.errors.length; ++i)
          doc.errors.push(this.errors[i]);
        for (let i = 0;i < this.warnings.length; ++i)
          doc.warnings.push(this.warnings[i]);
      } else {
        doc.errors = this.errors;
        doc.warnings = this.warnings;
      }
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
    }
    streamInfo() {
      return {
        comment: parsePrelude(this.prelude).comment,
        directives: this.directives,
        errors: this.errors,
        warnings: this.warnings
      };
    }
    *compose(tokens, forceDoc = false, endOffset = -1) {
      for (const token of tokens)
        yield* this.next(token);
      yield* this.end(forceDoc, endOffset);
    }
    *next(token) {
      if (node_process.env.LOG_STREAM)
        console.dir(token, { depth: null });
      switch (token.type) {
        case "directive":
          this.directives.add(token.source, (offset, message, warning) => {
            const pos = getErrorPos(token);
            pos[0] += offset;
            this.onError(pos, "BAD_DIRECTIVE", message, warning);
          });
          this.prelude.push(token.source);
          this.atDirectives = true;
          break;
        case "document": {
          const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
          if (this.atDirectives && !doc.directives.docStart)
            this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
          this.decorate(doc, false);
          if (this.doc)
            yield this.doc;
          this.doc = doc;
          this.atDirectives = false;
          break;
        }
        case "byte-order-mark":
        case "space":
          break;
        case "comment":
        case "newline":
          this.prelude.push(token.source);
          break;
        case "error": {
          const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
          const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
          if (this.atDirectives || !this.doc)
            this.errors.push(error);
          else
            this.doc.errors.push(error);
          break;
        }
        case "doc-end": {
          if (!this.doc) {
            const msg = "Unexpected doc-end without preceding document";
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
            break;
          }
          this.doc.directives.docEnd = true;
          const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
          this.decorate(this.doc, true);
          if (end.comment) {
            const dc = this.doc.comment;
            this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
          }
          this.doc.range[2] = end.offset;
          break;
        }
        default:
          this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
      }
    }
    *end(forceDoc = false, endOffset = -1) {
      if (this.doc) {
        this.decorate(this.doc, true);
        yield this.doc;
        this.doc = null;
      } else if (forceDoc) {
        const opts = Object.assign({ _directives: this.directives }, this.options);
        const doc = new Document.Document(undefined, opts);
        if (this.atDirectives)
          this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
        doc.range = [0, endOffset, endOffset];
        this.decorate(doc, false);
        yield doc;
      }
    }
  }
  exports2.Composer = Composer;
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS((exports2) => {
  var resolveBlockScalar = require_resolve_block_scalar();
  var resolveFlowScalar = require_resolve_flow_scalar();
  var errors = require_errors();
  var stringifyString = require_stringifyString();
  function resolveAsScalar(token, strict = true, onError) {
    if (token) {
      const _onError = (pos, code, message) => {
        const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
        if (onError)
          onError(offset, code, message);
        else
          throw new errors.YAMLParseError([offset, offset + 1], code, message);
      };
      switch (token.type) {
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
        case "block-scalar":
          return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
      }
    }
    return null;
  }
  function createScalarToken(value, context) {
    const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
    const source = stringifyString.stringifyString({ type, value }, {
      implicitKey,
      indent: indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    const end = context.end ?? [
      { type: "newline", offset: -1, indent, source: `
` }
    ];
    switch (source[0]) {
      case "|":
      case ">": {
        const he = source.indexOf(`
`);
        const head = source.substring(0, he);
        const body = source.substring(he + 1) + `
`;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, end))
          props.push({ type: "newline", offset: -1, indent, source: `
` });
        return { type: "block-scalar", offset, indent, props, source: body };
      }
      case '"':
        return { type: "double-quoted-scalar", offset, indent, source, end };
      case "'":
        return { type: "single-quoted-scalar", offset, indent, source, end };
      default:
        return { type: "scalar", offset, indent, source, end };
    }
  }
  function setScalarValue(token, value, context = {}) {
    let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
    let indent = "indent" in token ? token.indent : null;
    if (afterKey && typeof indent === "number")
      indent += 2;
    if (!type)
      switch (token.type) {
        case "single-quoted-scalar":
          type = "QUOTE_SINGLE";
          break;
        case "double-quoted-scalar":
          type = "QUOTE_DOUBLE";
          break;
        case "block-scalar": {
          const header = token.props[0];
          if (header.type !== "block-scalar-header")
            throw new Error("Invalid block scalar header");
          type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
          break;
        }
        default:
          type = "PLAIN";
      }
    const source = stringifyString.stringifyString({ type, value }, {
      implicitKey: implicitKey || indent === null,
      indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    switch (source[0]) {
      case "|":
      case ">":
        setBlockScalarValue(token, source);
        break;
      case '"':
        setFlowScalarValue(token, source, "double-quoted-scalar");
        break;
      case "'":
        setFlowScalarValue(token, source, "single-quoted-scalar");
        break;
      default:
        setFlowScalarValue(token, source, "scalar");
    }
  }
  function setBlockScalarValue(token, source) {
    const he = source.indexOf(`
`);
    const head = source.substring(0, he);
    const body = source.substring(he + 1) + `
`;
    if (token.type === "block-scalar") {
      const header = token.props[0];
      if (header.type !== "block-scalar-header")
        throw new Error("Invalid block scalar header");
      header.source = head;
      token.source = body;
    } else {
      const { offset } = token;
      const indent = "indent" in token ? token.indent : -1;
      const props = [
        { type: "block-scalar-header", offset, indent, source: head }
      ];
      if (!addEndtoBlockProps(props, "end" in token ? token.end : undefined))
        props.push({ type: "newline", offset: -1, indent, source: `
` });
      for (const key of Object.keys(token))
        if (key !== "type" && key !== "offset")
          delete token[key];
      Object.assign(token, { type: "block-scalar", indent, props, source: body });
    }
  }
  function addEndtoBlockProps(props, end) {
    if (end)
      for (const st of end)
        switch (st.type) {
          case "space":
          case "comment":
            props.push(st);
            break;
          case "newline":
            props.push(st);
            return true;
        }
    return false;
  }
  function setFlowScalarValue(token, source, type) {
    switch (token.type) {
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        token.type = type;
        token.source = source;
        break;
      case "block-scalar": {
        const end = token.props.slice(1);
        let oa = source.length;
        if (token.props[0].type === "block-scalar-header")
          oa -= token.props[0].source.length;
        for (const tok of end)
          tok.offset += oa;
        delete token.props;
        Object.assign(token, { type, source, end });
        break;
      }
      case "block-map":
      case "block-seq": {
        const offset = token.offset + source.length;
        const nl = { type: "newline", offset, indent: token.indent, source: `
` };
        delete token.items;
        Object.assign(token, { type, source, end: [nl] });
        break;
      }
      default: {
        const indent = "indent" in token ? token.indent : -1;
        const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type, indent, source, end });
      }
    }
  }
  exports2.createScalarToken = createScalarToken;
  exports2.resolveAsScalar = resolveAsScalar;
  exports2.setScalarValue = setScalarValue;
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS((exports2) => {
  var stringify = (cst) => ("type" in cst) ? stringifyToken(cst) : stringifyItem(cst);
  function stringifyToken(token) {
    switch (token.type) {
      case "block-scalar": {
        let res = "";
        for (const tok of token.props)
          res += stringifyToken(tok);
        return res + token.source;
      }
      case "block-map":
      case "block-seq": {
        let res = "";
        for (const item of token.items)
          res += stringifyItem(item);
        return res;
      }
      case "flow-collection": {
        let res = token.start.source;
        for (const item of token.items)
          res += stringifyItem(item);
        for (const st of token.end)
          res += st.source;
        return res;
      }
      case "document": {
        let res = stringifyItem(token);
        if (token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
      default: {
        let res = token.source;
        if ("end" in token && token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
    }
  }
  function stringifyItem({ start, key, sep, value }) {
    let res = "";
    for (const st of start)
      res += st.source;
    if (key)
      res += stringifyToken(key);
    if (sep)
      for (const st of sep)
        res += st.source;
    if (value)
      res += stringifyToken(value);
    return res;
  }
  exports2.stringify = stringify;
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS((exports2) => {
  var BREAK = Symbol("break visit");
  var SKIP = Symbol("skip children");
  var REMOVE = Symbol("remove item");
  function visit(cst, visitor) {
    if ("type" in cst && cst.type === "document")
      cst = { start: cst.start, value: cst.value };
    _visit(Object.freeze([]), cst, visitor);
  }
  visit.BREAK = BREAK;
  visit.SKIP = SKIP;
  visit.REMOVE = REMOVE;
  visit.itemAtPath = (cst, path) => {
    let item = cst;
    for (const [field, index] of path) {
      const tok = item?.[field];
      if (tok && "items" in tok) {
        item = tok.items[index];
      } else
        return;
    }
    return item;
  };
  visit.parentCollection = (cst, path) => {
    const parent = visit.itemAtPath(cst, path.slice(0, -1));
    const field = path[path.length - 1][0];
    const coll = parent?.[field];
    if (coll && "items" in coll)
      return coll;
    throw new Error("Parent collection not found");
  };
  function _visit(path, item, visitor) {
    let ctrl = visitor(item, path);
    if (typeof ctrl === "symbol")
      return ctrl;
    for (const field of ["key", "value"]) {
      const token = item[field];
      if (token && "items" in token) {
        for (let i = 0;i < token.items.length; ++i) {
          const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            token.items.splice(i, 1);
            i -= 1;
          }
        }
        if (typeof ctrl === "function" && field === "key")
          ctrl = ctrl(item, path);
      }
    }
    return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
  }
  exports2.visit = visit;
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS((exports2) => {
  var cstScalar = require_cst_scalar();
  var cstStringify = require_cst_stringify();
  var cstVisit = require_cst_visit();
  var BOM = "\uFEFF";
  var DOCUMENT = "\x02";
  var FLOW_END = "\x18";
  var SCALAR = "\x1F";
  var isCollection = (token) => !!token && ("items" in token);
  var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
  function prettyToken(token) {
    switch (token) {
      case BOM:
        return "<BOM>";
      case DOCUMENT:
        return "<DOC>";
      case FLOW_END:
        return "<FLOW_END>";
      case SCALAR:
        return "<SCALAR>";
      default:
        return JSON.stringify(token);
    }
  }
  function tokenType(source) {
    switch (source) {
      case BOM:
        return "byte-order-mark";
      case DOCUMENT:
        return "doc-mode";
      case FLOW_END:
        return "flow-error-end";
      case SCALAR:
        return "scalar";
      case "---":
        return "doc-start";
      case "...":
        return "doc-end";
      case "":
      case `
`:
      case `\r
`:
        return "newline";
      case "-":
        return "seq-item-ind";
      case "?":
        return "explicit-key-ind";
      case ":":
        return "map-value-ind";
      case "{":
        return "flow-map-start";
      case "}":
        return "flow-map-end";
      case "[":
        return "flow-seq-start";
      case "]":
        return "flow-seq-end";
      case ",":
        return "comma";
    }
    switch (source[0]) {
      case " ":
      case "\t":
        return "space";
      case "#":
        return "comment";
      case "%":
        return "directive-line";
      case "*":
        return "alias";
      case "&":
        return "anchor";
      case "!":
        return "tag";
      case "'":
        return "single-quoted-scalar";
      case '"':
        return "double-quoted-scalar";
      case "|":
      case ">":
        return "block-scalar-header";
    }
    return null;
  }
  exports2.createScalarToken = cstScalar.createScalarToken;
  exports2.resolveAsScalar = cstScalar.resolveAsScalar;
  exports2.setScalarValue = cstScalar.setScalarValue;
  exports2.stringify = cstStringify.stringify;
  exports2.visit = cstVisit.visit;
  exports2.BOM = BOM;
  exports2.DOCUMENT = DOCUMENT;
  exports2.FLOW_END = FLOW_END;
  exports2.SCALAR = SCALAR;
  exports2.isCollection = isCollection;
  exports2.isScalar = isScalar;
  exports2.prettyToken = prettyToken;
  exports2.tokenType = tokenType;
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS((exports2) => {
  var cst = require_cst();
  function isEmpty(ch) {
    switch (ch) {
      case undefined:
      case " ":
      case `
`:
      case "\r":
      case "\t":
        return true;
      default:
        return false;
    }
  }
  var hexDigits = new Set("0123456789ABCDEFabcdef");
  var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
  var flowIndicatorChars = new Set(",[]{}");
  var invalidAnchorChars = new Set(` ,[]{}
\r	`);
  var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);

  class Lexer {
    constructor() {
      this.atEnd = false;
      this.blockScalarIndent = -1;
      this.blockScalarKeep = false;
      this.buffer = "";
      this.flowKey = false;
      this.flowLevel = 0;
      this.indentNext = 0;
      this.indentValue = 0;
      this.lineEndPos = null;
      this.next = null;
      this.pos = 0;
    }
    *lex(source, incomplete = false) {
      if (source) {
        if (typeof source !== "string")
          throw TypeError("source is not a string");
        this.buffer = this.buffer ? this.buffer + source : source;
        this.lineEndPos = null;
      }
      this.atEnd = !incomplete;
      let next = this.next ?? "stream";
      while (next && (incomplete || this.hasChars(1)))
        next = yield* this.parseNext(next);
    }
    atLineEnd() {
      let i = this.pos;
      let ch = this.buffer[i];
      while (ch === " " || ch === "\t")
        ch = this.buffer[++i];
      if (!ch || ch === "#" || ch === `
`)
        return true;
      if (ch === "\r")
        return this.buffer[i + 1] === `
`;
      return false;
    }
    charAt(n) {
      return this.buffer[this.pos + n];
    }
    continueScalar(offset) {
      let ch = this.buffer[offset];
      if (this.indentNext > 0) {
        let indent = 0;
        while (ch === " ")
          ch = this.buffer[++indent + offset];
        if (ch === "\r") {
          const next = this.buffer[indent + offset + 1];
          if (next === `
` || !next && !this.atEnd)
            return offset + indent + 1;
        }
        return ch === `
` || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
      }
      if (ch === "-" || ch === ".") {
        const dt = this.buffer.substr(offset, 3);
        if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
          return -1;
      }
      return offset;
    }
    getLine() {
      let end = this.lineEndPos;
      if (typeof end !== "number" || end !== -1 && end < this.pos) {
        end = this.buffer.indexOf(`
`, this.pos);
        this.lineEndPos = end;
      }
      if (end === -1)
        return this.atEnd ? this.buffer.substring(this.pos) : null;
      if (this.buffer[end - 1] === "\r")
        end -= 1;
      return this.buffer.substring(this.pos, end);
    }
    hasChars(n) {
      return this.pos + n <= this.buffer.length;
    }
    setNext(state) {
      this.buffer = this.buffer.substring(this.pos);
      this.pos = 0;
      this.lineEndPos = null;
      this.next = state;
      return null;
    }
    peek(n) {
      return this.buffer.substr(this.pos, n);
    }
    *parseNext(next) {
      switch (next) {
        case "stream":
          return yield* this.parseStream();
        case "line-start":
          return yield* this.parseLineStart();
        case "block-start":
          return yield* this.parseBlockStart();
        case "doc":
          return yield* this.parseDocument();
        case "flow":
          return yield* this.parseFlowCollection();
        case "quoted-scalar":
          return yield* this.parseQuotedScalar();
        case "block-scalar":
          return yield* this.parseBlockScalar();
        case "plain-scalar":
          return yield* this.parsePlainScalar();
      }
    }
    *parseStream() {
      let line = this.getLine();
      if (line === null)
        return this.setNext("stream");
      if (line[0] === cst.BOM) {
        yield* this.pushCount(1);
        line = line.substring(1);
      }
      if (line[0] === "%") {
        let dirEnd = line.length;
        let cs = line.indexOf("#");
        while (cs !== -1) {
          const ch = line[cs - 1];
          if (ch === " " || ch === "\t") {
            dirEnd = cs - 1;
            break;
          } else {
            cs = line.indexOf("#", cs + 1);
          }
        }
        while (true) {
          const ch = line[dirEnd - 1];
          if (ch === " " || ch === "\t")
            dirEnd -= 1;
          else
            break;
        }
        const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
        yield* this.pushCount(line.length - n);
        this.pushNewline();
        return "stream";
      }
      if (this.atLineEnd()) {
        const sp = yield* this.pushSpaces(true);
        yield* this.pushCount(line.length - sp);
        yield* this.pushNewline();
        return "stream";
      }
      yield cst.DOCUMENT;
      return yield* this.parseLineStart();
    }
    *parseLineStart() {
      const ch = this.charAt(0);
      if (!ch && !this.atEnd)
        return this.setNext("line-start");
      if (ch === "-" || ch === ".") {
        if (!this.atEnd && !this.hasChars(4))
          return this.setNext("line-start");
        const s = this.peek(3);
        if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
          yield* this.pushCount(3);
          this.indentValue = 0;
          this.indentNext = 0;
          return s === "---" ? "doc" : "stream";
        }
      }
      this.indentValue = yield* this.pushSpaces(false);
      if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
        this.indentNext = this.indentValue;
      return yield* this.parseBlockStart();
    }
    *parseBlockStart() {
      const [ch0, ch1] = this.peek(2);
      if (!ch1 && !this.atEnd)
        return this.setNext("block-start");
      if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
        const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
        this.indentNext = this.indentValue + 1;
        this.indentValue += n;
        return "block-start";
      }
      return "doc";
    }
    *parseDocument() {
      yield* this.pushSpaces(true);
      const line = this.getLine();
      if (line === null)
        return this.setNext("doc");
      let n = yield* this.pushIndicators();
      switch (line[n]) {
        case "#":
          yield* this.pushCount(line.length - n);
        case undefined:
          yield* this.pushNewline();
          return yield* this.parseLineStart();
        case "{":
        case "[":
          yield* this.pushCount(1);
          this.flowKey = false;
          this.flowLevel = 1;
          return "flow";
        case "}":
        case "]":
          yield* this.pushCount(1);
          return "doc";
        case "*":
          yield* this.pushUntil(isNotAnchorChar);
          return "doc";
        case '"':
        case "'":
          return yield* this.parseQuotedScalar();
        case "|":
        case ">":
          n += yield* this.parseBlockScalarHeader();
          n += yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - n);
          yield* this.pushNewline();
          return yield* this.parseBlockScalar();
        default:
          return yield* this.parsePlainScalar();
      }
    }
    *parseFlowCollection() {
      let nl, sp;
      let indent = -1;
      do {
        nl = yield* this.pushNewline();
        if (nl > 0) {
          sp = yield* this.pushSpaces(false);
          this.indentValue = indent = sp;
        } else {
          sp = 0;
        }
        sp += yield* this.pushSpaces(true);
      } while (nl + sp > 0);
      const line = this.getLine();
      if (line === null)
        return this.setNext("flow");
      if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
        const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
        if (!atFlowEndMarker) {
          this.flowLevel = 0;
          yield cst.FLOW_END;
          return yield* this.parseLineStart();
        }
      }
      let n = 0;
      while (line[n] === ",") {
        n += yield* this.pushCount(1);
        n += yield* this.pushSpaces(true);
        this.flowKey = false;
      }
      n += yield* this.pushIndicators();
      switch (line[n]) {
        case undefined:
          return "flow";
        case "#":
          yield* this.pushCount(line.length - n);
          return "flow";
        case "{":
        case "[":
          yield* this.pushCount(1);
          this.flowKey = false;
          this.flowLevel += 1;
          return "flow";
        case "}":
        case "]":
          yield* this.pushCount(1);
          this.flowKey = true;
          this.flowLevel -= 1;
          return this.flowLevel ? "flow" : "doc";
        case "*":
          yield* this.pushUntil(isNotAnchorChar);
          return "flow";
        case '"':
        case "'":
          this.flowKey = true;
          return yield* this.parseQuotedScalar();
        case ":": {
          const next = this.charAt(1);
          if (this.flowKey || isEmpty(next) || next === ",") {
            this.flowKey = false;
            yield* this.pushCount(1);
            yield* this.pushSpaces(true);
            return "flow";
          }
        }
        default:
          this.flowKey = false;
          return yield* this.parsePlainScalar();
      }
    }
    *parseQuotedScalar() {
      const quote = this.charAt(0);
      let end = this.buffer.indexOf(quote, this.pos + 1);
      if (quote === "'") {
        while (end !== -1 && this.buffer[end + 1] === "'")
          end = this.buffer.indexOf("'", end + 2);
      } else {
        while (end !== -1) {
          let n = 0;
          while (this.buffer[end - 1 - n] === "\\")
            n += 1;
          if (n % 2 === 0)
            break;
          end = this.buffer.indexOf('"', end + 1);
        }
      }
      const qb = this.buffer.substring(0, end);
      let nl = qb.indexOf(`
`, this.pos);
      if (nl !== -1) {
        while (nl !== -1) {
          const cs = this.continueScalar(nl + 1);
          if (cs === -1)
            break;
          nl = qb.indexOf(`
`, cs);
        }
        if (nl !== -1) {
          end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
        }
      }
      if (end === -1) {
        if (!this.atEnd)
          return this.setNext("quoted-scalar");
        end = this.buffer.length;
      }
      yield* this.pushToIndex(end + 1, false);
      return this.flowLevel ? "flow" : "doc";
    }
    *parseBlockScalarHeader() {
      this.blockScalarIndent = -1;
      this.blockScalarKeep = false;
      let i = this.pos;
      while (true) {
        const ch = this.buffer[++i];
        if (ch === "+")
          this.blockScalarKeep = true;
        else if (ch > "0" && ch <= "9")
          this.blockScalarIndent = Number(ch) - 1;
        else if (ch !== "-")
          break;
      }
      return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
    }
    *parseBlockScalar() {
      let nl = this.pos - 1;
      let indent = 0;
      let ch;
      loop:
        for (let i2 = this.pos;ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case `
`:
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === `
`)
                break;
            }
            default:
              break loop;
          }
        }
      if (!ch && !this.atEnd)
        return this.setNext("block-scalar");
      if (indent >= this.indentNext) {
        if (this.blockScalarIndent === -1)
          this.indentNext = indent;
        else {
          this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
        }
        do {
          const cs = this.continueScalar(nl + 1);
          if (cs === -1)
            break;
          nl = this.buffer.indexOf(`
`, cs);
        } while (nl !== -1);
        if (nl === -1) {
          if (!this.atEnd)
            return this.setNext("block-scalar");
          nl = this.buffer.length;
        }
      }
      let i = nl + 1;
      ch = this.buffer[i];
      while (ch === " ")
        ch = this.buffer[++i];
      if (ch === "\t") {
        while (ch === "\t" || ch === " " || ch === "\r" || ch === `
`)
          ch = this.buffer[++i];
        nl = i - 1;
      } else if (!this.blockScalarKeep) {
        do {
          let i2 = nl - 1;
          let ch2 = this.buffer[i2];
          if (ch2 === "\r")
            ch2 = this.buffer[--i2];
          const lastChar = i2;
          while (ch2 === " ")
            ch2 = this.buffer[--i2];
          if (ch2 === `
` && i2 >= this.pos && i2 + 1 + indent > lastChar)
            nl = i2;
          else
            break;
        } while (true);
      }
      yield cst.SCALAR;
      yield* this.pushToIndex(nl + 1, true);
      return yield* this.parseLineStart();
    }
    *parsePlainScalar() {
      const inFlow = this.flowLevel > 0;
      let end = this.pos - 1;
      let i = this.pos - 1;
      let ch;
      while (ch = this.buffer[++i]) {
        if (ch === ":") {
          const next = this.buffer[i + 1];
          if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
            break;
          end = i;
        } else if (isEmpty(ch)) {
          let next = this.buffer[i + 1];
          if (ch === "\r") {
            if (next === `
`) {
              i += 1;
              ch = `
`;
              next = this.buffer[i + 1];
            } else
              end = i;
          }
          if (next === "#" || inFlow && flowIndicatorChars.has(next))
            break;
          if (ch === `
`) {
            const cs = this.continueScalar(i + 1);
            if (cs === -1)
              break;
            i = Math.max(i, cs - 2);
          }
        } else {
          if (inFlow && flowIndicatorChars.has(ch))
            break;
          end = i;
        }
      }
      if (!ch && !this.atEnd)
        return this.setNext("plain-scalar");
      yield cst.SCALAR;
      yield* this.pushToIndex(end + 1, true);
      return inFlow ? "flow" : "doc";
    }
    *pushCount(n) {
      if (n > 0) {
        yield this.buffer.substr(this.pos, n);
        this.pos += n;
        return n;
      }
      return 0;
    }
    *pushToIndex(i, allowEmpty) {
      const s = this.buffer.slice(this.pos, i);
      if (s) {
        yield s;
        this.pos += s.length;
        return s.length;
      } else if (allowEmpty)
        yield "";
      return 0;
    }
    *pushIndicators() {
      let n = 0;
      loop:
        while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            case "?":
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
      return n;
    }
    *pushTag() {
      if (this.charAt(1) === "<") {
        let i = this.pos + 2;
        let ch = this.buffer[i];
        while (!isEmpty(ch) && ch !== ">")
          ch = this.buffer[++i];
        return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
      } else {
        let i = this.pos + 1;
        let ch = this.buffer[i];
        while (ch) {
          if (tagChars.has(ch))
            ch = this.buffer[++i];
          else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
            ch = this.buffer[i += 3];
          } else
            break;
        }
        return yield* this.pushToIndex(i, false);
      }
    }
    *pushNewline() {
      const ch = this.buffer[this.pos];
      if (ch === `
`)
        return yield* this.pushCount(1);
      else if (ch === "\r" && this.charAt(1) === `
`)
        return yield* this.pushCount(2);
      else
        return 0;
    }
    *pushSpaces(allowTabs) {
      let i = this.pos - 1;
      let ch;
      do {
        ch = this.buffer[++i];
      } while (ch === " " || allowTabs && ch === "\t");
      const n = i - this.pos;
      if (n > 0) {
        yield this.buffer.substr(this.pos, n);
        this.pos = i;
      }
      return n;
    }
    *pushUntil(test) {
      let i = this.pos;
      let ch = this.buffer[i];
      while (!test(ch))
        ch = this.buffer[++i];
      return yield* this.pushToIndex(i, false);
    }
  }
  exports2.Lexer = Lexer;
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS((exports2) => {
  class LineCounter {
    constructor() {
      this.lineStarts = [];
      this.addNewLine = (offset) => this.lineStarts.push(offset);
      this.linePos = (offset) => {
        let low = 0;
        let high = this.lineStarts.length;
        while (low < high) {
          const mid = low + high >> 1;
          if (this.lineStarts[mid] < offset)
            low = mid + 1;
          else
            high = mid;
        }
        if (this.lineStarts[low] === offset)
          return { line: low + 1, col: 1 };
        if (low === 0)
          return { line: 0, col: offset };
        const start = this.lineStarts[low - 1];
        return { line: low, col: offset - start + 1 };
      };
    }
  }
  exports2.LineCounter = LineCounter;
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS((exports2) => {
  var node_process = require("process");
  var cst = require_cst();
  var lexer = require_lexer();
  function includesToken(list, type) {
    for (let i = 0;i < list.length; ++i)
      if (list[i].type === type)
        return true;
    return false;
  }
  function findNonEmptyIndex(list) {
    for (let i = 0;i < list.length; ++i) {
      switch (list[i].type) {
        case "space":
        case "comment":
        case "newline":
          break;
        default:
          return i;
      }
    }
    return -1;
  }
  function isFlowToken(token) {
    switch (token?.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
      case "flow-collection":
        return true;
      default:
        return false;
    }
  }
  function getPrevProps(parent) {
    switch (parent.type) {
      case "document":
        return parent.start;
      case "block-map": {
        const it = parent.items[parent.items.length - 1];
        return it.sep ?? it.start;
      }
      case "block-seq":
        return parent.items[parent.items.length - 1].start;
      default:
        return [];
    }
  }
  function getFirstKeyStartProps(prev) {
    if (prev.length === 0)
      return [];
    let i = prev.length;
    loop:
      while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
    while (prev[++i]?.type === "space") {}
    return prev.splice(i, prev.length);
  }
  function arrayPushArray(target, source) {
    if (source.length < 1e5)
      Array.prototype.push.apply(target, source);
    else
      for (let i = 0;i < source.length; ++i)
        target.push(source[i]);
  }
  function fixFlowSeqItems(fc) {
    if (fc.start.type === "flow-seq-start") {
      for (const it of fc.items) {
        if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
          if (it.key)
            it.value = it.key;
          delete it.key;
          if (isFlowToken(it.value)) {
            if (it.value.end)
              arrayPushArray(it.value.end, it.sep);
            else
              it.value.end = it.sep;
          } else
            arrayPushArray(it.start, it.sep);
          delete it.sep;
        }
      }
    }
  }

  class Parser {
    constructor(onNewLine) {
      this.atNewLine = true;
      this.atScalar = false;
      this.indent = 0;
      this.offset = 0;
      this.onKeyLine = false;
      this.stack = [];
      this.source = "";
      this.type = "";
      this.lexer = new lexer.Lexer;
      this.onNewLine = onNewLine;
    }
    *parse(source, incomplete = false) {
      if (this.onNewLine && this.offset === 0)
        this.onNewLine(0);
      for (const lexeme of this.lexer.lex(source, incomplete))
        yield* this.next(lexeme);
      if (!incomplete)
        yield* this.end();
    }
    *next(source) {
      this.source = source;
      if (node_process.env.LOG_TOKENS)
        console.log("|", cst.prettyToken(source));
      if (this.atScalar) {
        this.atScalar = false;
        yield* this.step();
        this.offset += source.length;
        return;
      }
      const type = cst.tokenType(source);
      if (!type) {
        const message = `Not a YAML token: ${source}`;
        yield* this.pop({ type: "error", offset: this.offset, message, source });
        this.offset += source.length;
      } else if (type === "scalar") {
        this.atNewLine = false;
        this.atScalar = true;
        this.type = "scalar";
      } else {
        this.type = type;
        yield* this.step();
        switch (type) {
          case "newline":
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine)
              this.onNewLine(this.offset + source.length);
            break;
          case "space":
            if (this.atNewLine && source[0] === " ")
              this.indent += source.length;
            break;
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
            if (this.atNewLine)
              this.indent += source.length;
            break;
          case "doc-mode":
          case "flow-error-end":
            return;
          default:
            this.atNewLine = false;
        }
        this.offset += source.length;
      }
    }
    *end() {
      while (this.stack.length > 0)
        yield* this.pop();
    }
    get sourceToken() {
      const st = {
        type: this.type,
        offset: this.offset,
        indent: this.indent,
        source: this.source
      };
      return st;
    }
    *step() {
      const top = this.peek(1);
      if (this.type === "doc-end" && top?.type !== "doc-end") {
        while (this.stack.length > 0)
          yield* this.pop();
        this.stack.push({
          type: "doc-end",
          offset: this.offset,
          source: this.source
        });
        return;
      }
      if (!top)
        return yield* this.stream();
      switch (top.type) {
        case "document":
          return yield* this.document(top);
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return yield* this.scalar(top);
        case "block-scalar":
          return yield* this.blockScalar(top);
        case "block-map":
          return yield* this.blockMap(top);
        case "block-seq":
          return yield* this.blockSequence(top);
        case "flow-collection":
          return yield* this.flowCollection(top);
        case "doc-end":
          return yield* this.documentEnd(top);
      }
      yield* this.pop();
    }
    peek(n) {
      return this.stack[this.stack.length - n];
    }
    *pop(error) {
      const token = error ?? this.stack.pop();
      if (!token) {
        const message = "Tried to pop an empty stack";
        yield { type: "error", offset: this.offset, source: "", message };
      } else if (this.stack.length === 0) {
        yield token;
      } else {
        const top = this.peek(1);
        if (token.type === "block-scalar") {
          token.indent = "indent" in top ? top.indent : 0;
        } else if (token.type === "flow-collection" && top.type === "document") {
          token.indent = 0;
        }
        if (token.type === "flow-collection")
          fixFlowSeqItems(token);
        switch (top.type) {
          case "document":
            top.value = token;
            break;
          case "block-scalar":
            top.props.push(token);
            break;
          case "block-map": {
            const it = top.items[top.items.length - 1];
            if (it.value) {
              top.items.push({ start: [], key: token, sep: [] });
              this.onKeyLine = true;
              return;
            } else if (it.sep) {
              it.value = token;
            } else {
              Object.assign(it, { key: token, sep: [] });
              this.onKeyLine = !it.explicitKey;
              return;
            }
            break;
          }
          case "block-seq": {
            const it = top.items[top.items.length - 1];
            if (it.value)
              top.items.push({ start: [], value: token });
            else
              it.value = token;
            break;
          }
          case "flow-collection": {
            const it = top.items[top.items.length - 1];
            if (!it || it.value)
              top.items.push({ start: [], key: token, sep: [] });
            else if (it.sep)
              it.value = token;
            else
              Object.assign(it, { key: token, sep: [] });
            return;
          }
          default:
            yield* this.pop();
            yield* this.pop(token);
        }
        if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
          const last = token.items[token.items.length - 1];
          if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
            if (top.type === "document")
              top.end = last.start;
            else
              top.items.push({ start: last.start });
            token.items.splice(-1, 1);
          }
        }
      }
    }
    *stream() {
      switch (this.type) {
        case "directive-line":
          yield { type: "directive", offset: this.offset, source: this.source };
          return;
        case "byte-order-mark":
        case "space":
        case "comment":
        case "newline":
          yield this.sourceToken;
          return;
        case "doc-mode":
        case "doc-start": {
          const doc = {
            type: "document",
            offset: this.offset,
            start: []
          };
          if (this.type === "doc-start")
            doc.start.push(this.sourceToken);
          this.stack.push(doc);
          return;
        }
      }
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML stream`,
        source: this.source
      };
    }
    *document(doc) {
      if (doc.value)
        return yield* this.lineEnd(doc);
      switch (this.type) {
        case "doc-start": {
          if (findNonEmptyIndex(doc.start) !== -1) {
            yield* this.pop();
            yield* this.step();
          } else
            doc.start.push(this.sourceToken);
          return;
        }
        case "anchor":
        case "tag":
        case "space":
        case "comment":
        case "newline":
          doc.start.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(doc);
      if (bv)
        this.stack.push(bv);
      else {
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML document`,
          source: this.source
        };
      }
    }
    *scalar(scalar) {
      if (this.type === "map-value-ind") {
        const prev = getPrevProps(this.peek(2));
        const start = getFirstKeyStartProps(prev);
        let sep;
        if (scalar.end) {
          sep = scalar.end;
          sep.push(this.sourceToken);
          delete scalar.end;
        } else
          sep = [this.sourceToken];
        const map = {
          type: "block-map",
          offset: scalar.offset,
          indent: scalar.indent,
          items: [{ start, key: scalar, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map;
      } else
        yield* this.lineEnd(scalar);
    }
    *blockScalar(scalar) {
      switch (this.type) {
        case "space":
        case "comment":
        case "newline":
          scalar.props.push(this.sourceToken);
          return;
        case "scalar":
          scalar.source = this.source;
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine) {
            let nl = this.source.indexOf(`
`) + 1;
            while (nl !== 0) {
              this.onNewLine(this.offset + nl);
              nl = this.source.indexOf(`
`, nl) + 1;
            }
          }
          yield* this.pop();
          break;
        default:
          yield* this.pop();
          yield* this.step();
      }
    }
    *blockMap(map) {
      const it = map.items[map.items.length - 1];
      switch (this.type) {
        case "newline":
          this.onKeyLine = false;
          if (it.value) {
            const end = "end" in it.value ? it.value.end : undefined;
            const last = Array.isArray(end) ? end[end.length - 1] : undefined;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              map.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "space":
        case "comment":
          if (it.value) {
            map.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            if (this.atIndentedComment(it.start, map.indent)) {
              const prev = map.items[map.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                map.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
      }
      if (this.indent >= map.indent) {
        const atMapIndent = !this.onKeyLine && this.indent === map.indent;
        const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
        let start = [];
        if (atNextItem && it.sep && !it.value) {
          const nl = [];
          for (let i = 0;i < it.sep.length; ++i) {
            const st = it.sep[i];
            switch (st.type) {
              case "newline":
                nl.push(i);
                break;
              case "space":
                break;
              case "comment":
                if (st.indent > map.indent)
                  nl.length = 0;
                break;
              default:
                nl.length = 0;
            }
          }
          if (nl.length >= 2)
            start = it.sep.splice(nl[1]);
        }
        switch (this.type) {
          case "anchor":
          case "tag":
            if (atNextItem || it.value) {
              start.push(this.sourceToken);
              map.items.push({ start });
              this.onKeyLine = true;
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "explicit-key-ind":
            if (!it.sep && !it.explicitKey) {
              it.start.push(this.sourceToken);
              it.explicitKey = true;
            } else if (atNextItem || it.value) {
              start.push(this.sourceToken);
              map.items.push({ start, explicitKey: true });
            } else {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [this.sourceToken], explicitKey: true }]
              });
            }
            this.onKeyLine = true;
            return;
          case "map-value-ind":
            if (it.explicitKey) {
              if (!it.sep) {
                if (includesToken(it.start, "newline")) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else {
                  const start2 = getFirstKeyStartProps(it.start);
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                  });
                }
              } else if (it.value) {
                map.items.push({ start: [], key: null, sep: [this.sourceToken] });
              } else if (includesToken(it.sep, "map-value-ind")) {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start, key: null, sep: [this.sourceToken] }]
                });
              } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                const start2 = getFirstKeyStartProps(it.start);
                const key = it.key;
                const sep = it.sep;
                sep.push(this.sourceToken);
                delete it.key;
                delete it.sep;
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: start2, key, sep }]
                });
              } else if (start.length > 0) {
                it.sep = it.sep.concat(start, this.sourceToken);
              } else {
                it.sep.push(this.sourceToken);
              }
            } else {
              if (!it.sep) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else if (it.value || atNextItem) {
                map.items.push({ start, key: null, sep: [this.sourceToken] });
              } else if (includesToken(it.sep, "map-value-ind")) {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [], key: null, sep: [this.sourceToken] }]
                });
              } else {
                it.sep.push(this.sourceToken);
              }
            }
            this.onKeyLine = true;
            return;
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar": {
            const fs = this.flowScalar(this.type);
            if (atNextItem || it.value) {
              map.items.push({ start, key: fs, sep: [] });
              this.onKeyLine = true;
            } else if (it.sep) {
              this.stack.push(fs);
            } else {
              Object.assign(it, { key: fs, sep: [] });
              this.onKeyLine = true;
            }
            return;
          }
          default: {
            const bv = this.startBlockValue(map);
            if (bv) {
              if (bv.type === "block-seq") {
                if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                  yield* this.pop({
                    type: "error",
                    offset: this.offset,
                    message: "Unexpected block-seq-ind on same line with key",
                    source: this.source
                  });
                  return;
                }
              } else if (atMapIndent) {
                map.items.push({ start });
              }
              this.stack.push(bv);
              return;
            }
          }
        }
      }
      yield* this.pop();
      yield* this.step();
    }
    *blockSequence(seq) {
      const it = seq.items[seq.items.length - 1];
      switch (this.type) {
        case "newline":
          if (it.value) {
            const end = "end" in it.value ? it.value.end : undefined;
            const last = Array.isArray(end) ? end[end.length - 1] : undefined;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              seq.items.push({ start: [this.sourceToken] });
          } else
            it.start.push(this.sourceToken);
          return;
        case "space":
        case "comment":
          if (it.value)
            seq.items.push({ start: [this.sourceToken] });
          else {
            if (this.atIndentedComment(it.start, seq.indent)) {
              const prev = seq.items[seq.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                seq.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
        case "anchor":
        case "tag":
          if (it.value || this.indent <= seq.indent)
            break;
          it.start.push(this.sourceToken);
          return;
        case "seq-item-ind":
          if (this.indent !== seq.indent)
            break;
          if (it.value || includesToken(it.start, "seq-item-ind"))
            seq.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
      }
      if (this.indent > seq.indent) {
        const bv = this.startBlockValue(seq);
        if (bv) {
          this.stack.push(bv);
          return;
        }
      }
      yield* this.pop();
      yield* this.step();
    }
    *flowCollection(fc) {
      const it = fc.items[fc.items.length - 1];
      if (this.type === "flow-error-end") {
        let top;
        do {
          yield* this.pop();
          top = this.peek(1);
        } while (top?.type === "flow-collection");
      } else if (fc.end.length === 0) {
        switch (this.type) {
          case "comma":
          case "explicit-key-ind":
            if (!it || it.sep)
              fc.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
          case "map-value-ind":
            if (!it || it.value)
              fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
            else if (it.sep)
              it.sep.push(this.sourceToken);
            else
              Object.assign(it, { key: null, sep: [this.sourceToken] });
            return;
          case "space":
          case "comment":
          case "newline":
          case "anchor":
          case "tag":
            if (!it || it.value)
              fc.items.push({ start: [this.sourceToken] });
            else if (it.sep)
              it.sep.push(this.sourceToken);
            else
              it.start.push(this.sourceToken);
            return;
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar": {
            const fs = this.flowScalar(this.type);
            if (!it || it.value)
              fc.items.push({ start: [], key: fs, sep: [] });
            else if (it.sep)
              this.stack.push(fs);
            else
              Object.assign(it, { key: fs, sep: [] });
            return;
          }
          case "flow-map-end":
          case "flow-seq-end":
            fc.end.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(fc);
        if (bv)
          this.stack.push(bv);
        else {
          yield* this.pop();
          yield* this.step();
        }
      } else {
        const parent = this.peek(2);
        if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
          yield* this.pop();
          yield* this.step();
        } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          fixFlowSeqItems(fc);
          const sep = fc.end.splice(1, fc.end.length);
          sep.push(this.sourceToken);
          const map = {
            type: "block-map",
            offset: fc.offset,
            indent: fc.indent,
            items: [{ start, key: fc, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else {
          yield* this.lineEnd(fc);
        }
      }
    }
    flowScalar(type) {
      if (this.onNewLine) {
        let nl = this.source.indexOf(`
`) + 1;
        while (nl !== 0) {
          this.onNewLine(this.offset + nl);
          nl = this.source.indexOf(`
`, nl) + 1;
        }
      }
      return {
        type,
        offset: this.offset,
        indent: this.indent,
        source: this.source
      };
    }
    startBlockValue(parent) {
      switch (this.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return this.flowScalar(this.type);
        case "block-scalar-header":
          return {
            type: "block-scalar",
            offset: this.offset,
            indent: this.indent,
            props: [this.sourceToken],
            source: ""
          };
        case "flow-map-start":
        case "flow-seq-start":
          return {
            type: "flow-collection",
            offset: this.offset,
            indent: this.indent,
            start: this.sourceToken,
            items: [],
            end: []
          };
        case "seq-item-ind":
          return {
            type: "block-seq",
            offset: this.offset,
            indent: this.indent,
            items: [{ start: [this.sourceToken] }]
          };
        case "explicit-key-ind": {
          this.onKeyLine = true;
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          start.push(this.sourceToken);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, explicitKey: true }]
          };
        }
        case "map-value-ind": {
          this.onKeyLine = true;
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, key: null, sep: [this.sourceToken] }]
          };
        }
      }
      return null;
    }
    atIndentedComment(start, indent) {
      if (this.type !== "comment")
        return false;
      if (this.indent <= indent)
        return false;
      return start.every((st) => st.type === "newline" || st.type === "space");
    }
    *documentEnd(docEnd) {
      if (this.type !== "doc-mode") {
        if (docEnd.end)
          docEnd.end.push(this.sourceToken);
        else
          docEnd.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
      }
    }
    *lineEnd(token) {
      switch (this.type) {
        case "comma":
        case "doc-start":
        case "doc-end":
        case "flow-seq-end":
        case "flow-map-end":
        case "map-value-ind":
          yield* this.pop();
          yield* this.step();
          break;
        case "newline":
          this.onKeyLine = false;
        case "space":
        case "comment":
        default:
          if (token.end)
            token.end.push(this.sourceToken);
          else
            token.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
      }
    }
  }
  exports2.Parser = Parser;
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS((exports2) => {
  var composer = require_composer();
  var Document = require_Document();
  var errors = require_errors();
  var log = require_log();
  var identity = require_identity();
  var lineCounter = require_line_counter();
  var parser = require_parser();
  function parseOptions(options) {
    const prettyErrors = options.prettyErrors !== false;
    const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter || null;
    return { lineCounter: lineCounter$1, prettyErrors };
  }
  function parseAllDocuments(source, options = {}) {
    const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
    const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
    const composer$1 = new composer.Composer(options);
    const docs = Array.from(composer$1.compose(parser$1.parse(source)));
    if (prettyErrors && lineCounter2)
      for (const doc of docs) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
    if (docs.length > 0)
      return docs;
    return Object.assign([], { empty: true }, composer$1.streamInfo());
  }
  function parseDocument(source, options = {}) {
    const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
    const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
    const composer$1 = new composer.Composer(options);
    let doc = null;
    for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
      if (!doc)
        doc = _doc;
      else if (doc.options.logLevel !== "silent") {
        doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
        break;
      }
    }
    if (prettyErrors && lineCounter2) {
      doc.errors.forEach(errors.prettifyError(source, lineCounter2));
      doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
    }
    return doc;
  }
  function parse(src, reviver, options) {
    let _reviver = undefined;
    if (typeof reviver === "function") {
      _reviver = reviver;
    } else if (options === undefined && reviver && typeof reviver === "object") {
      options = reviver;
    }
    const doc = parseDocument(src, options);
    if (!doc)
      return null;
    doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
    if (doc.errors.length > 0) {
      if (doc.options.logLevel !== "silent")
        throw doc.errors[0];
      else
        doc.errors = [];
    }
    return doc.toJS(Object.assign({ reviver: _reviver }, options));
  }
  function stringify(value, replacer, options) {
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === undefined && replacer) {
      options = replacer;
    }
    if (typeof options === "string")
      options = options.length;
    if (typeof options === "number") {
      const indent = Math.round(options);
      options = indent < 1 ? undefined : indent > 8 ? { indent: 8 } : { indent };
    }
    if (value === undefined) {
      const { keepUndefined } = options ?? replacer ?? {};
      if (!keepUndefined)
        return;
    }
    if (identity.isDocument(value) && !_replacer)
      return value.toString(options);
    return new Document.Document(value, _replacer, options).toString(options);
  }
  exports2.parse = parse;
  exports2.parseAllDocuments = parseAllDocuments;
  exports2.parseDocument = parseDocument;
  exports2.stringify = stringify;
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS((exports2) => {
  var composer = require_composer();
  var Document = require_Document();
  var Schema = require_Schema();
  var errors = require_errors();
  var Alias = require_Alias();
  var identity = require_identity();
  var Pair = require_Pair();
  var Scalar = require_Scalar();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var cst = require_cst();
  var lexer = require_lexer();
  var lineCounter = require_line_counter();
  var parser = require_parser();
  var publicApi = require_public_api();
  var visit = require_visit();
  exports2.Composer = composer.Composer;
  exports2.Document = Document.Document;
  exports2.Schema = Schema.Schema;
  exports2.YAMLError = errors.YAMLError;
  exports2.YAMLParseError = errors.YAMLParseError;
  exports2.YAMLWarning = errors.YAMLWarning;
  exports2.Alias = Alias.Alias;
  exports2.isAlias = identity.isAlias;
  exports2.isCollection = identity.isCollection;
  exports2.isDocument = identity.isDocument;
  exports2.isMap = identity.isMap;
  exports2.isNode = identity.isNode;
  exports2.isPair = identity.isPair;
  exports2.isScalar = identity.isScalar;
  exports2.isSeq = identity.isSeq;
  exports2.Pair = Pair.Pair;
  exports2.Scalar = Scalar.Scalar;
  exports2.YAMLMap = YAMLMap.YAMLMap;
  exports2.YAMLSeq = YAMLSeq.YAMLSeq;
  exports2.CST = cst;
  exports2.Lexer = lexer.Lexer;
  exports2.LineCounter = lineCounter.LineCounter;
  exports2.Parser = parser.Parser;
  exports2.parse = publicApi.parse;
  exports2.parseAllDocuments = publicApi.parseAllDocuments;
  exports2.parseDocument = publicApi.parseDocument;
  exports2.stringify = publicApi.stringify;
  exports2.visit = visit.visit;
  exports2.visitAsync = visit.visitAsync;
});

// src/main.ts
var exports_main = {};
__export(exports_main, {
  default: () => IBDeckPlugin
});
module.exports = __toCommonJS(exports_main);
var import_obsidian2 = require("obsidian");

// src/core/markdown.ts
function escapeHtml(raw) {
  return String(raw ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function renderInline(raw) {
  if (!raw)
    return "";
  const codes = [];
  let text = String(raw).replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = codes.length;
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `\x00CODE${idx}\x00`;
  });
  text = text.replace(/<br\s*\/?>/gi, "\x00BR\x00");
  text = escapeHtml(text);
  text = text.replace(/\x00BR\x00/g, "<br>");
  text = text.replace(/\[(pos|neg|warn|em|navy):([^\]]+)\]/g, (_m, tone, label) => {
    return `<span class="ibd-pill is-${tone}">${label}</span>`;
  });
  text = text.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target, alias) => {
    const label = alias || target;
    return `<a href="#" class="ibd-wikilink" data-href="${target.trim()}">${label.trim()}</a>`;
  });
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>");
  text = text.replace(/\x00CODE(\d+)\x00/g, (_m, i) => codes[Number(i)] || "");
  return text;
}
function parseTableCells(rowLine) {
  let trimmed = rowLine.trim();
  if (trimmed.startsWith("|"))
    trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|"))
    trimmed = trimmed.slice(0, -1);
  const out = [];
  let cur = "";
  let bracketDepth = 0;
  for (let i = 0;i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "[" && trimmed[i + 1] === "[") {
      bracketDepth++;
      cur += "[[";
      i++;
    } else if (ch === "]" && trimmed[i + 1] === "]" && bracketDepth > 0) {
      bracketDepth--;
      cur += "]]";
      i++;
    } else if (ch === "\\" && trimmed[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (ch === "|" && bracketDepth === 0) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}
function isTableSeparator(line) {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-"))
    return false;
  const cells = parseTableCells(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}
function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, `
`).split(`
`);
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    const hm = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (hm) {
      const level = hm[1].length;
      html.push(`<h${level} class="ibd-md-h${level}">${renderInline(hm[2])}</h${level}>`);
      i++;
      continue;
    }
    if (/^(?:\*{3,}|_{3,})$/.test(trimmed)) {
      html.push("<hr>");
      i++;
      continue;
    }
    if (trimmed.startsWith(">")) {
      const qLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      html.push(`<blockquote class="ibd-quote">${renderInline(qLines.join(" "))}</blockquote>`);
      continue;
    }
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableCells(lines[i]);
      const aligns = parseTableCells(lines[i + 1]).map((c) => {
        if (c.startsWith(":") && c.endsWith(":"))
          return "center";
        if (c.endsWith(":"))
          return "right";
        if (c.startsWith(":"))
          return "left";
        return "";
      });
      i += 2;
      const rowsHtml = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        const cells = parseTableCells(lines[i]);
        let rowClass = "";
        if (cells.length > 0) {
          const mod = /^\[(total|alert|pos|group)\]\s*(.*)$/i.exec(cells[0]);
          if (mod) {
            const kind = mod[1].toLowerCase();
            rowClass = ` class="row-${kind}"`;
            cells[0] = mod[2];
            if (kind === "group" && cells.slice(1).every((c) => !c)) {
              rowsHtml.push(`<tr class="row-group"><td colspan="${headers.length}" class="col-left">${renderInline(cells[0])}</td></tr>`);
              i++;
              continue;
            }
          }
        }
        const tds = headers.map((_h, colIdx) => {
          const val = cells[colIdx] ?? "";
          const al = aligns[colIdx] || (colIdx === 0 ? "left" : "right");
          return `<td class="col-${al}">${renderInline(val)}</td>`;
        });
        rowsHtml.push(`<tr${rowClass}>${tds.join("")}</tr>`);
        i++;
      }
      const ths = headers.map((h, colIdx) => {
        const al = aligns[colIdx] || (colIdx === 0 ? "left" : "right");
        return `<th class="col-${al}">${renderInline(h)}</th>`;
      });
      html.push(`<table class="ibd-table"><thead><tr>${ths.join("")}</tr></thead><tbody>${rowsHtml.join("")}</tbody></table>`);
      continue;
    }
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const tag = ordered ? "ol" : "ul";
      const items = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = ordered ? /^\d+\.\s+(.+)$/.exec(cur) : /^[-*]\s+(.+)$/.exec(cur);
        if (!m)
          break;
        items.push(`<li>${renderInline(m[1])}</li>`);
        i++;
      }
      html.push(`<${tag} class="ibd-list">${items.join("")}</${tag}>`);
      continue;
    }
    const pLines = [];
    while (i < lines.length && lines[i].trim() !== "" && !/^(#{1,4}\s+|[-*]\s+|\d+\.\s+|>)/.test(lines[i].trim()) && !(lines[i].includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))) {
      pLines.push(lines[i].trim());
      i++;
    }
    html.push(`<p class="ibd-p">${renderInline(pLines.join(" "))}</p>`);
  }
  return html.join(`
`);
}

// src/core/parser.ts
var import_yaml = __toESM(require_dist(), 1);

// src/core/registries.ts
class Registry {
  items = new Map;
  register(item) {
    this.items.set(item.id, item);
  }
  get(id) {
    return this.items.get(id);
  }
  has(id) {
    return this.items.has(id);
  }
  list() {
    return Array.from(this.items.values());
  }
  ids() {
    return Array.from(this.items.keys());
  }
}
var ThemeRegistry = new Registry;
var LayoutRegistry = new Registry;
var BlockRegistry = new Registry;
var ChartRegistry = new Registry;
function exportCatalogMarkdown() {
  const lines = [];
  lines.push(`# IB Deck Registry Catalog
`);
  lines.push("## 1. Themes (`theme: <id>` in frontmatter)");
  for (const t of ThemeRegistry.list()) {
    lines.push(`- \`${t.id}\` — **${t.name}**: ${t.description}`);
  }
  lines.push("\n## 2. Layouts (`@layout: <id>` per slide, separate slots with `+++`)");
  for (const l of LayoutRegistry.list()) {
    const dims = l.slotDims.map((d, i) => `S${i + 1}:${d.widthPx}×${d.heightPx}`).join(", ");
    lines.push(`- \`${l.id}\` (${l.slots} slot${l.slots > 1 ? "s" : ""}, ${dims}) — ${l.description}`);
  }
  lines.push("\n## 3. Semantic Blocks (` ```block:<id> `) ");
  for (const b of BlockRegistry.list()) {
    lines.push(`- \`block:${b.id}\` — ${b.summary}`);
  }
  lines.push("\n## 4. Chart Compilers (` ```chart:<id> `)");
  for (const c of ChartRegistry.list()) {
    lines.push(`- \`chart:${c.id}\` — ${c.summary}`);
  }
  return lines.join(`
`);
}

// src/core/blocks.ts
function normTone(raw) {
  if (!raw)
    return "neutral";
  const s = String(raw).toLowerCase().trim();
  if (s === "pos" || s === "ok" || s === "teal" || s === "up")
    return "pos";
  if (s === "neg" || s === "bad" || s === "red" || s === "down" || s === "alert")
    return "neg";
  if (s === "warn" || s === "amber")
    return "warn";
  if (s === "em" || s === "cobalt" || s === "blue" || s === "accent")
    return "em";
  return "neutral";
}
function renderExhibitWrap(title, unit, inner) {
  if (!title && !unit)
    return inner;
  return `<div class="ibd-exhibit">
    <div class="ibd-exhibit-hd">
      <span class="ibd-exhibit-title">${renderInline(title || "")}</span>
      <span class="ibd-exhibit-unit">${renderInline(unit || "")}</span>
    </div>
    ${inner}
  </div>`;
}
function renderKvRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0)
    return "";
  const html = rows.map((r) => {
    const [k, v, toneRaw] = Array.isArray(r) ? r : [r?.key ?? r?.k, r?.value ?? r?.v, r?.tone];
    const tone = normTone(toneRaw);
    const cls = tone !== "neutral" ? ` is-${tone}` : "";
    return `<div class="ibd-kv-row"><span class="ibd-kv-k">${renderInline(String(k ?? ""))}</span><span class="ibd-kv-v${cls}">${renderInline(String(v ?? ""))}</span></div>`;
  }).join("");
  return `<div class="ibd-kv">${html}</div>`;
}
var BUILTIN_BLOCKS = [
  {
    id: "cover",
    summary: "Flagship institutional report cover with kicker, title, subtitle, 3–4 KPI ledger strip, and metadata.",
    requiredKeys: ["title"],
    example: `kicker: SECTOR DEEP DIVE · CROSS-CHECK
date: 2026-11-19
title: Global Memory Supply & Pricing
subtitle: 2024A–2028E Cross-Model Reconciliation
kpis:
  - [-21.6%, 27E DRAM Deficit, neg]
meta:
  - [Primary Sources, Company filings & Feishu master model]`,
    renderHtml(data) {
      const kpis = Array.isArray(data?.kpis) ? data.kpis : [];
      const meta = Array.isArray(data?.meta) ? data.meta : [];
      const kpiHtml = kpis.map((item) => {
        const [val, lbl, toneRaw] = Array.isArray(item) ? item : [item?.val ?? item?.value, item?.label, item?.tone];
        const tone = normTone(toneRaw);
        return `<div class="ibd-cover-kpi">
            <div class="ibd-cover-kpi-val${tone !== "neutral" ? ` is-${tone}` : ""}">${renderInline(String(val ?? ""))}</div>
            <div class="ibd-cover-kpi-lbl">${renderInline(String(lbl ?? ""))}</div>
          </div>`;
      }).join("");
      const metaHtml = meta.map((m) => {
        const [k, v] = Array.isArray(m) ? m : [m?.label ?? m?.k, m?.value ?? m?.v];
        return `<div><strong>${escapeHtml(String(k ?? ""))}</strong>：${renderInline(String(v ?? ""))}</div>`;
      }).join("");
      return `<div class="ibd-cover">
        <div class="ibd-cover-top">
          <span>${renderInline(String(data?.kicker || ""))}</span>
          <span>${escapeHtml(String(data?.date || ""))}</span>
        </div>
        <div class="ibd-cover-hero">
          <h1>${renderInline(String(data?.title || ""))}</h1>
          ${data?.subtitle ? `<p class="ibd-cover-sub">${renderInline(String(data.subtitle))}</p>` : ""}
        </div>
        ${kpis.length ? `<div class="ibd-cover-kpis cols-${Math.min(4, Math.max(2, kpis.length))}">${kpiHtml}</div>` : ""}
        ${meta.length ? `<div class="ibd-cover-meta">${metaHtml}</div>` : ""}
      </div>`;
    }
  },
  {
    id: "pillar",
    summary: "Single executive thesis column (`tag` + `title` + `kpi` BigValue + `rows` KV ledger).",
    requiredKeys: ["title"],
    example: `tag: 01 · DRAM 短缺
tone: neg
title: 服务器放量压倒消费减产
kpi: -14.3 EB
kpiSub: 2027E 无约束缺口
rows:
  - [27E 需求, 66.4 EB]
  - [27E 供给, 52.1 EB]`,
    renderHtml(data) {
      const tone = normTone(data?.tone);
      const toneCls = tone !== "neutral" ? ` is-${tone}` : "";
      return `<div class="ibd-pillar${toneCls}">
        ${data?.tag ? `<div class="ibd-pillar-tag">${renderInline(String(data.tag))}</div>` : ""}
        <div class="ibd-pillar-title">${renderInline(String(data?.title || ""))}</div>
        ${data?.kpi ? `<div class="ibd-bigval${toneCls}">
                <div class="ibd-bigval-num">${renderInline(String(data.kpi))}</div>
                ${data?.kpiSub ? `<div class="ibd-bigval-sub">${renderInline(String(data.kpiSub))}</div>` : ""}
              </div>` : ""}
        ${renderKvRows(data?.rows || [])}
      </div>`;
    }
  },
  {
    id: "kpis",
    summary: "Evidence.dev style BigValue KPI cards (1-column stack or N-column row).",
    requiredKeys: ["items"],
    example: `cols: 1
items:
  - [value: "+1.14 / +2.13 EB", sub: "27E/28E 跨模型 HBM 缺口", tone: neg]`,
    renderHtml(data) {
      const items = Array.isArray(data?.items) ? data.items : [];
      const cols = Number(data?.cols || 1);
      const cards = items.map((it) => {
        const [val, sub, toneRaw] = Array.isArray(it) ? it : [it?.value ?? it?.val, it?.sub ?? it?.label, it?.tone];
        const tone = normTone(toneRaw);
        const toneCls = tone !== "neutral" ? ` is-${tone}` : "";
        return `<div class="ibd-bigval${toneCls}">
            <div class="ibd-bigval-num">${renderInline(String(val ?? ""))}</div>
            ${sub ? `<div class="ibd-bigval-sub">${renderInline(String(sub))}</div>` : ""}
          </div>`;
      }).join("");
      return `<div class="ibd-kpi-grid cols-${cols}">${cards}</div>`;
    }
  },
  {
    id: "kv",
    summary: "Hairline-separated Key-Value analytical ledger with optional hero `kpi` header.",
    requiredKeys: ["rows"],
    example: `title: 核心假设对账
kpi: $14.5–15.8/GB
kpiSub: 26Q3 实绩锚
kpiTone: em
rows:
  - [26E Server DDR5, "$18.6/GB", em]
  - [28E 空头情景, "$6.4/GB", neg]`,
    renderHtml(data) {
      const kpiTone = normTone(data?.kpiTone ?? data?.tone);
      const hero = data?.kpi ? `<div class="ibd-bigval${kpiTone !== "neutral" ? ` is-${kpiTone}` : ""}" style="margin-bottom:8px;">
            <div class="ibd-bigval-num">${renderInline(String(data.kpi))}</div>
            ${data?.kpiSub ? `<div class="ibd-bigval-sub">${renderInline(String(data.kpiSub))}</div>` : ""}
          </div>` : "";
      return renderExhibitWrap(data?.title, data?.unit, `${hero}${renderKvRows(data?.rows || [])}`);
    }
  },
  {
    id: "flow",
    summary: "Horizontal value-driver / unit-economics formula chain (`A × B = C ➔ D`).",
    requiredKeys: ["steps"],
    example: `steps:
  - [8%–11%, HBM Bit 份额]
  - op: "×"
  - [2.8–3.2×, 晶圆耗片折损]
  - op: "="
  - [22% → 29%, 吞噬总晶圆, em]
  - op: "➔"
  - [再挤出 3–5 EB, 常规 DRAM 缺口扩大, neg]`,
    renderHtml(data) {
      const steps = Array.isArray(data?.steps) ? data.steps : [];
      const parts = [];
      for (const st of steps) {
        if (typeof st === "string" && st.length <= 4) {
          parts.push(`<div class="ibd-op">${escapeHtml(st)}</div>`);
        } else if (st && typeof st === "object" && !Array.isArray(st) && "op" in st && !("val" in st) && !("value" in st)) {
          parts.push(`<div class="ibd-op">${escapeHtml(String(st.op))}</div>`);
        } else {
          const [val, lbl, toneRaw, trailingOp] = Array.isArray(st) ? st : [st?.val ?? st?.value, st?.label ?? st?.sub, st?.tone, st?.nextOp];
          const tone = normTone(toneRaw);
          parts.push(`<div class="ibd-node${tone !== "neutral" ? ` is-${tone}` : ""}">
            <b>${renderInline(String(val ?? ""))}</b>
            ${lbl ? `<span>${renderInline(String(lbl))}</span>` : ""}
          </div>`);
          if (trailingOp) {
            parts.push(`<div class="ibd-op">${escapeHtml(String(trailingOp))}</div>`);
          }
        }
      }
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-flow">${parts.join("")}</div>`);
    }
  },
  {
    id: "barlist",
    summary: "Tremor/Evidence proportional ranking bars (auto-scales bar widths from numeric scores).",
    requiredKeys: ["items"],
    example: `title: 26Q3 五大厂 NAND ASP 排行
unit: 对比 25Q1 涨幅
items:
  - [SK 海力士, "$0.342/GB (4.4×)", 0.342, pos]
  - [三星 SEC, "$0.285/GB (4.6×)", 0.285]`,
    renderHtml(data) {
      const items = Array.isArray(data?.items) ? data.items : [];
      const parsed = items.map((it) => {
        if (Array.isArray(it)) {
          return { label: it[0], display: it[1], score: Number(it[2] ?? 0), tone: normTone(it[3]) };
        }
        return {
          label: it?.label,
          display: it?.display ?? it?.value,
          score: Number(it?.score ?? it?.num ?? 0),
          tone: normTone(it?.tone)
        };
      });
      const maxScore = Math.max(0.000000001, ...parsed.map((p) => Math.abs(p.score)));
      const rows = parsed.map((p) => {
        const pct = Math.max(4, Math.min(100, Math.round(Math.abs(p.score) / maxScore * 100)));
        const cls = p.tone !== "neutral" ? ` is-${p.tone}` : "";
        return `<div class="ibd-baritem${cls}" style="--pct:${pct}%;">
            <span>${renderInline(String(p.label ?? ""))}</span>
            <b>${renderInline(String(p.display ?? ""))}</b>
          </div>`;
      }).join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-barlist">${rows}</div>`);
    }
  },
  {
    id: "catbar",
    summary: "100% segmented mix-shift comparison bars with shared legend.",
    requiredKeys: ["bars"],
    example: `categories:
  - [3–5年长协, pos]
  - [一年期, em]
  - [季度议价, neutral]
  - [现货 (<5%), neg]
bars:
  - label: 2024A 合约结构
    values: [4, 13, 79, 4]
  - label: 2027E 合约结构
    values: [60, 10, 26, 4]`,
    renderHtml(data, ctx) {
      const palette = [
        ctx.theme.tokens.pos,
        ctx.theme.tokens.secondary,
        "#94A3B8",
        ctx.theme.tokens.neg,
        ctx.theme.tokens.warn
      ];
      const toneColor = (t, i = 0) => {
        if (!t)
          return palette[i % palette.length];
        if (t.startsWith("#"))
          return t;
        const nt = normTone(t);
        if (nt === "pos")
          return ctx.theme.tokens.pos;
        if (nt === "neg")
          return ctx.theme.tokens.neg;
        if (nt === "warn")
          return ctx.theme.tokens.warn;
        if (nt === "em")
          return ctx.theme.tokens.secondary;
        return "#94A3B8";
      };
      const cats = (data?.categories || []).map((c, idx) => {
        if (Array.isArray(c))
          return { name: String(c[0]), color: toneColor(c[1], idx) };
        if (typeof c === "string")
          return { name: c, color: palette[idx % palette.length] };
        return { name: String(c?.name ?? ""), color: toneColor(c?.tone ?? c?.color, idx) };
      });
      const barsHtml = (data?.bars || []).map((b) => {
        const vals = (b?.values || []).map((v) => Number(v) || 0);
        const sum = Math.max(0.000000001, vals.reduce((a, x) => a + x, 0));
        const segs = vals.map((v, idx) => {
          const pct = v / sum * 100;
          const col = cats[idx]?.color || palette[idx % palette.length];
          const txt = pct >= 14 ? `${Math.round(pct)}%` : "";
          return `<div class="ibd-catseg" style="width:${pct.toFixed(1)}%;background:${col};">${txt}</div>`;
        }).join("");
        return `<div class="ibd-catrow">
            <div class="ibd-catlabel">${renderInline(String(b?.label || ""))}</div>
            <div class="ibd-catbar">${segs}</div>
          </div>`;
      }).join("");
      const legendHtml = cats.length ? `<div class="ibd-catlegend">${cats.map((c) => `<span><i class="ibd-catdot" style="background:${c.color};"></i>${escapeHtml(c.name)}</span>`).join("")}</div>` : "";
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-catwrap">${barsHtml}${legendHtml}</div>`);
    }
  },
  {
    id: "matrix",
    summary: "2D sensitivity / clearing heatmap table (`ok:` / `warn:` / `bad:` / `bad!:` cell prefixes).",
    requiredKeys: ["cols", "rows"],
    example: `title: 2027E 出清敏感度矩阵
unit: 上限 26.6 EB
cols: [CPU \\ 配存, 冻结 380G, 共识 625G]
rows:
  - [保守 52M, "ok: 19.8 EB", "warn: 32.5 EB"]
  - [基准 64M, "ok: 24.2 EB", "bad!: 39.8 EB"]`,
    renderHtml(data) {
      const cols = Array.isArray(data?.cols) ? data.cols : [];
      const rows = Array.isArray(data?.rows) ? data.rows : [];
      const ths = cols.map((c) => `<th>${renderInline(String(c))}</th>`).join("");
      const trs = rows.map((r) => {
        const tds = (r || []).map((cell, cIdx) => {
          if (cIdx === 0)
            return `<td>${renderInline(String(cell ?? ""))}</td>`;
          const raw = String(cell ?? "").trim();
          const m = /^(ok|pos|warn|bad|neg)(!)?:\s*([\s\S]*)$/i.exec(raw);
          if (!m)
            return `<td>${renderInline(raw)}</td>`;
          const kind = m[1].toLowerCase();
          const cls = [
            kind === "ok" || kind === "pos" ? "cell-ok" : kind === "warn" ? "cell-warn" : "cell-bad",
            m[2] === "!" ? "cell-focus" : ""
          ].filter(Boolean).join(" ");
          return `<td class="${cls}">${renderInline(m[3])}</td>`;
        }).join("");
        return `<tr>${tds}</tr>`;
      }).join("");
      return renderExhibitWrap(data?.title, data?.unit, `<table class="ibd-table ibd-matrix"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`);
    }
  },
  {
    id: "vs",
    summary: "Side-by-side Bull vs Bear or Old vs New regime contrast matrix.",
    requiredKeys: ["cols", "rows"],
    example: `title: 2028E 多空核心假设对决
cols: [对比维度, 空头：均值回归, 多头：高位平台]
rows:
  - [定价锚, 非长协坍塌倒逼重谈, 50–70% 硬长协锁死底价]
  - [28E DRAM ASP, "[neg:$6.4/GB]", "[pos:$19.5/GB]"]`,
    renderHtml(data) {
      const cols = data?.cols || ["维度", "左方", "右方"];
      const rows = data?.rows || [];
      const ths = cols.map((c, idx) => `<th class="${idx === 0 ? "col-left" : "col-left"}">${renderInline(String(c))}</th>`).join("");
      const trs = rows.map((r) => {
        const tds = (r || []).map((c, idx) => `<td class="col-left${idx === 0 ? " ibd-vs-dim" : ""}">${renderInline(String(c ?? ""))}</td>`).join("");
        return `<tr>${tds}</tr>`;
      }).join("");
      return renderExhibitWrap(data?.title, data?.unit, `<table class="ibd-table ibd-vs"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`);
    }
  },
  {
    id: "signposts",
    summary: "Horizontal milestone catalyst & falsification tracker.",
    requiredKeys: ["items"],
    example: `items:
  - time: 2026Q4 财报季
    title: 核查韩日原厂预收款
    rows:
      - [多头验证, 合同负债续增, pos]
      - [空头警示, 现货倒挂扩散, neg]`,
    renderHtml(data) {
      const items = Array.isArray(data?.items) ? data.items : [];
      const cols = Math.min(4, Math.max(1, items.length));
      const cards = items.map((it) => {
        return `<div class="ibd-signpost">
            ${it?.time ? `<div class="ibd-signpost-time">${renderInline(String(it.time))}</div>` : ""}
            <div class="ibd-signpost-title">${renderInline(String(it?.title || ""))}</div>
            ${renderKvRows(it?.rows || [])}
          </div>`;
      }).join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-signposts cols-${cols}">${cards}</div>`);
    }
  }
];
function registerBuiltinBlocks() {
  for (const b of BUILTIN_BLOCKS) {
    BlockRegistry.register(b);
  }
}

// src/core/charts.ts
function cjkWidth(s) {
  let w = 0;
  for (const ch of String(s || "")) {
    w += ch.charCodeAt(0) > 127 ? 1 : 0.55;
  }
  return w;
}
function buildBasePlotly(traces, layoutOverrides, ctx, title, unit, heightOverride) {
  const pal = ctx.theme.chartPalette;
  const tok = ctx.theme.tokens;
  const headerDeduct = title || unit ? 28 : 0;
  const takeawayDeduct = ctx.hasTakeaway ? 52 : 0;
  const computedHeight = Math.max(180, heightOverride ? Number(heightOverride) : ctx.slotDim.heightPx - headerDeduct - takeawayDeduct);
  const legendNames = [];
  let hasOutsideLabels = Boolean(layoutOverrides.annotations?.length);
  for (const tr of traces) {
    if (tr.showlegend !== false && tr.name)
      legendNames.push(String(tr.name));
    if (tr.type === "bar" || tr.type === "waterfall") {
      tr.constraintext ??= "none";
      tr.textangle ??= 0;
      if (tr.textposition === "inside")
        tr.insidetextanchor ??= "middle";
      if (tr.textposition === "outside") {
        tr.cliponaxis ??= false;
        hasOutsideLabels = true;
      }
    } else if (tr.type === "scatter" && String(tr.mode || "").includes("text")) {
      tr.cliponaxis ??= false;
      hasOutsideLabels = true;
    }
  }
  const showLegend = layoutOverrides.showlegend ?? legendNames.length > 1;
  let estRows = 0;
  if (showLegend && legendNames.length > 0) {
    const estPx = legendNames.reduce((acc, nm) => acc + 44 + 12 * cjkWidth(nm), 0);
    const usableW = Math.max(260, ctx.slotDim.widthPx - 30);
    estRows = Math.max(1, Math.ceil(estPx / usableW));
  }
  let defaultTop = 18;
  if (estRows === 1)
    defaultTop = hasOutsideLabels ? 46 : 40;
  else if (estRows >= 2)
    defaultTop = 38 + 22 * estRows + (hasOutsideLabels ? 6 : 0);
  const uX = layoutOverrides.xaxis || {};
  const uY = layoutOverrides.yaxis || {};
  const uLeg = layoutOverrides.legend || {};
  const uMar = layoutOverrides.margin || {};
  const layout = {
    ...layoutOverrides,
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: pal.plotBg,
    colorway: pal.colorway,
    showlegend: showLegend,
    autosize: true,
    font: {
      family: tok.fontSans,
      size: 11.5,
      color: pal.textColor
    },
    hoverlabel: {
      bgcolor: pal.hoverBg,
      font: { color: pal.hoverText, size: 12 }
    },
    xaxis: {
      type: "category",
      tickangle: 0,
      automargin: true,
      showgrid: false,
      linecolor: pal.axisColor,
      linewidth: 1,
      tickfont: { size: 11, color: pal.textColor },
      ...uX
    },
    yaxis: {
      automargin: true,
      gridcolor: pal.gridColor,
      zeroline: true,
      zerolinecolor: pal.axisColor,
      zerolinewidth: 1,
      tickfont: { size: 11, color: pal.mutedText },
      ...uY
    },
    legend: {
      orientation: "h",
      x: 0,
      xanchor: "left",
      y: 1.03,
      yanchor: "bottom",
      font: { size: 11, color: pal.textColor },
      ...uLeg
    },
    margin: {
      t: Math.max(defaultTop, Number(uMar.t || 0)),
      b: 32,
      l: 42,
      r: 18,
      ...Object.fromEntries(Object.entries(uMar).filter(([k]) => k !== "t"))
    }
  };
  if (layout.legend.orientation === "h" && Number(layout.legend.y ?? 1.02) >= 0.95) {
    layout.legend.yanchor = "bottom";
  }
  if (layout.yaxis2) {
    layout.yaxis2 = {
      automargin: true,
      showgrid: false,
      zeroline: false,
      tickfont: { size: 11, color: pal.mutedText },
      ...layout.yaxis2
    };
    if (!("r" in uMar))
      layout.margin.r = Math.max(layout.margin.r, 46);
  }
  return {
    title,
    unit,
    heightPx: computedHeight,
    data: traces,
    layout,
    config: { responsive: true, displayModeBar: false }
  };
}
function fmtNum(val, fmt) {
  if (!fmt)
    return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, "");
  const m = /^([^0-9{]*)\{:?\.?(\d+)?f?\}(.*)$/.exec(fmt);
  if (m) {
    const [, pre, dec, suf] = m;
    const digits = dec !== undefined ? Number(dec) : 1;
    return `${pre}${val.toFixed(digits)}${suf}`;
  }
  return `${fmt}${val}`;
}
var BUILTIN_CHARTS = [
  {
    id: "waterfall",
    summary: "Think-Cell attribution waterfall bridge (`start` / `delta` / `total`) with optional ceiling/floor line.",
    requiredKeys: ["items"],
    example: `title: 2025A → 2027E 需求增量拆解桥
unit: 单位：EB
ceiling: { y: 52.1, label: "27E 物理有效供给上限 52.1 EB" }
items:
  - [2025A 基数, start, 39.3]
  - [非 DC 萎缩, delta, -2.4]
  - [服务器扩容, delta, 29.5]
  - [2027E 总需求, total]`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const items = data?.items || [];
      const cats = [];
      const measures = [];
      const ys = [];
      const texts = [];
      let running = 0;
      const peaks = [];
      const suffix = String(data?.suffix || "");
      for (const it of items) {
        const [rawCat, rawKind, rawVal, customText] = Array.isArray(it) ? it : [it?.label ?? it?.x, it?.kind ?? it?.measure ?? "delta", it?.value ?? it?.y ?? 0, it?.text];
        const kind = String(rawKind || "delta").toLowerCase();
        const measure = kind === "start" || kind === "absolute" ? "absolute" : kind === "total" ? "total" : "relative";
        const val = Number(rawVal || 0);
        cats.push(String(rawCat ?? ""));
        measures.push(measure);
        if (measure === "absolute") {
          running = val;
          ys.push(val);
          peaks.push(running);
          texts.push(customText ?? `${fmtNum(val)}${suffix}`);
        } else if (measure === "relative") {
          const prev = running;
          running += val;
          ys.push(val);
          peaks.push(Math.max(prev, running));
          const sign = val >= 0 ? "+" : "";
          texts.push(customText ?? `${sign}${fmtNum(val)}${suffix}`);
        } else {
          ys.push(0);
          peaks.push(running);
          texts.push(customText ?? `${fmtNum(running)}${suffix}`);
        }
      }
      const ref = data?.ceiling || data?.refLine;
      const maxPeak = Math.max(...peaks, ref ? Number(ref.y) : 0, 1);
      const yRange = data?.yRange || [0, Number((maxPeak * 1.22).toFixed(2))];
      const trace = {
        type: "waterfall",
        x: cats,
        measure: measures,
        y: ys,
        text: texts,
        textposition: "outside",
        textfont: { size: 11.5, color: pal.textColor },
        connector: { line: { color: pal.axisColor, width: 1, dash: "dot" } },
        totals: { marker: { color: tok.primary } },
        increasing: { marker: { color: tok.secondary } },
        decreasing: { marker: { color: tok.pos } },
        hovertemplate: "%{x}: %{text}<extra></extra>",
        showlegend: false
      };
      const shapes = [];
      const annotations = [];
      if (ref && ref.y !== undefined) {
        const ry = Number(ref.y);
        const rc = ref.color || tok.neg;
        shapes.push({
          type: "line",
          xref: "paper",
          x0: 0,
          x1: 1,
          yref: "y",
          y0: ry,
          y1: ry,
          line: { color: rc, width: 2, dash: "dash" }
        });
        if (ref.label) {
          annotations.push({
            xref: "paper",
            x: 0.01,
            xanchor: "left",
            yref: "y",
            y: ry,
            yanchor: "bottom",
            yshift: 4,
            text: `<b>${ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10.5, color: rc }
          });
        }
      }
      return buildBasePlotly([trace], { yaxis: { range: yRange }, shapes, annotations }, ctx, data?.title, data?.unit, data?.height);
    }
  },
  {
    id: "stacked-combo",
    summary: "Think-Cell stacked column with auto stack totals, suppressed tiny slivers, and pill-backed line overlay.",
    requiredKeys: ["x", "bars"],
    example: `title: 全球需求拆分 vs 物理供给
unit: 单位：EB
x: [2025A, 2026E, 2027E]
bars:
  - name: 非数据中心
    y: [23.0, 21.3, 20.6]
  - name: 服务器
    y: [16.3, 25.9, 45.8]
line:
  name: 有效供给
  y: [39.0, 43.3, 52.1]`,
    compile(data, ctx) {
      const pal = ctx.theme.chartPalette;
      const tok = ctx.theme.tokens;
      const x = data?.x || [];
      const bars = data?.bars || [];
      const line = data?.line;
      const totals = x.map((_xi, i) => bars.reduce((s, b) => s + Number(b.y?.[i] || 0), 0));
      const maxVal = Math.max(...totals, ...line?.y || [0], 1);
      const yRange = data?.yRange || [0, Number((maxVal * 1.18).toFixed(2))];
      const span = yRange[1] - yRange[0];
      const barColors = [pal.paleBar, tok.secondary, tok.sky, tok.pos, tok.warn];
      const traces = bars.map((b, idx) => {
        const col = b.color || barColors[idx % barColors.length];
        const ys = (b.y || []).map(Number);
        const texts = ys.map((v, i) => {
          if (v / span < 0.075)
            return "";
          return b.text?.[i] ?? fmtNum(v, data?.barFmt);
        });
        const isPale = idx === 0 && !b.color && !ctx.theme.isDark;
        return {
          name: b.name,
          type: "bar",
          x,
          y: ys,
          marker: { color: col },
          text: texts,
          textposition: "inside",
          textfont: { size: 11, color: isPale ? tok.ink : "#FFFFFF" },
          hovertemplate: `%{x}<br>${b.name}: %{y:,.1f}<extra></extra>`
        };
      });
      const annotations = [];
      if (data?.showTotals !== false) {
        x.forEach((xi, i) => {
          annotations.push({
            x: xi,
            y: totals[i],
            text: `<b>${fmtNum(totals[i], data?.totalFmt)}</b>`,
            showarrow: false,
            yshift: 11,
            font: { size: 11, color: pal.textColor }
          });
        });
      }
      if (line && Array.isArray(line.y)) {
        const lc = line.color || tok.neg;
        const lys = line.y.map(Number);
        traces.push({
          name: line.name,
          type: "scatter",
          mode: "lines+markers",
          x,
          y: lys,
          line: { color: lc, width: 2.8, dash: line.dash || "solid" },
          marker: { size: 8, color: lc, line: { color: pal.plotBg, width: 2 } },
          hovertemplate: `%{x}<br>${line.name}: %{y:,.1f}<extra></extra>`
        });
        const labels = line.labels || [];
        labels.forEach((lbl, i) => {
          if (!lbl)
            return;
          const below = lys[i] < totals[i] - 0.04 * span;
          const yshift = below ? -16 : Math.abs(lys[i] - totals[i]) < 0.08 * span ? 25 : 14;
          annotations.push({
            x: x[i],
            y: lys[i],
            text: `<b>${lbl}</b>`,
            showarrow: false,
            yshift,
            bgcolor: pal.badgeBg,
            borderpad: 2,
            font: { size: 10.5, color: lc }
          });
        });
      }
      return buildBasePlotly(traces, { barmode: "stack", yaxis: { range: yRange, tickprefix: data?.tickprefix || "" }, annotations }, ctx, data?.title, data?.unit, data?.height);
    }
  },
  {
    id: "dual-axis",
    summary: "Grouped column (left axis) + non-overlapping upper-band secondary line (right axis).",
    requiredKeys: ["x", "bars"],
    example: `title: HBM 供需对比与晶圆消耗占比
unit: 左轴：EB｜右轴：%
x: [2025A, 2026E, 2027E]
bars:
  - { name: 需求, y: [2.08, 3.61, 5.99] }
  - { name: 供给, y: [2.30, 3.54, 4.85] }
line:
  name: 晶圆占比
  y: [19, 22, 27]
  suffix: "%"`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x = data?.x || [];
      const bars = data?.bars || [];
      const line = data?.line;
      const maxBar = Math.max(1, ...bars.flatMap((b) => (b.y || []).map(Number)));
      const yRange = data?.yRange || [0, Number((maxBar * (line ? 1.48 : 1.22)).toFixed(2))];
      const cols = [tok.secondary, tok.pos, tok.primary];
      const traces = bars.map((b, idx) => {
        const col = b.color || cols[idx % cols.length];
        const ys = (b.y || []).map(Number);
        return {
          name: b.name,
          type: "bar",
          x,
          y: ys,
          marker: { color: col },
          text: b.text || ys.map((v) => fmtNum(v, data?.barFmt)),
          textposition: "outside",
          textfont: { size: 10.5, color: col },
          hovertemplate: `%{x}<br>${b.name}: %{y}<extra></extra>`
        };
      });
      const layout = { barmode: "group", yaxis: { range: yRange } };
      if (line && Array.isArray(line.y)) {
        const lc = line.color || tok.neg;
        const lys = line.y.map(Number);
        const suf = line.suffix ?? "%";
        const minL = Math.min(...lys);
        const maxL = Math.max(...lys);
        const spanL = Math.max(maxL - minL, maxL * 0.25, 1);
        layout.yaxis2 = {
          overlaying: "y",
          side: "right",
          range: data?.y2Range || [0, Number((maxL + spanL * 0.35).toFixed(1))],
          ticksuffix: suf
        };
        traces.push({
          name: line.name,
          type: "scatter",
          mode: "lines+markers+text",
          yaxis: "y2",
          x,
          y: lys,
          line: { color: lc, width: 2.5, dash: line.dash || "dot" },
          marker: { size: 7.5, color: lc, line: { color: pal.plotBg, width: 1.5 } },
          text: line.text || lys.map((v) => `${v}${suf}`),
          textposition: "top center",
          textfont: { size: 10.5, color: lc },
          hovertemplate: `%{x}<br>${line.name}: %{y}${suf}<extra></extra>`
        });
      }
      return buildBasePlotly(traces, layout, ctx, data?.title, data?.unit, data?.height);
    }
  },
  {
    id: "football-field",
    summary: "IB Valuation / Price-Band floating horizontal range bars with actual/spot markers and reference line.",
    requiredKeys: ["rows"],
    example: `title: 估值区间足球场对照
unit: USD / Share
ref: { x: 150, label: "现价 $150" }
valFmt: "\${:.0f}"
rows:
  - { label: "DCF (WACC 8.5–9.5%)", low: 165, high: 215, actual: 190 }
  - { label: "27E EV/EBITDA Comps", low: 140, high: 185, actual: 162 }`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const rev = [...data?.rows || []].reverse();
      const fmt = data?.valFmt || "${:.1f}";
      const labels = rev.map((r) => String(r.label ?? r[0] ?? ""));
      const lows = rev.map((r) => Number(r.low ?? r[1] ?? 0));
      const highs = rev.map((r) => Number(r.high ?? r[2] ?? 0));
      const spans = highs.map((h, i) => h - lows[i]);
      const allX = [...lows, ...highs];
      rev.forEach((r) => {
        if (r.actual !== undefined)
          allX.push(Number(r.actual));
        if (r.spot !== undefined)
          allX.push(Number(r.spot));
      });
      if (data?.ref?.x !== undefined)
        allX.push(Number(data.ref.x));
      const maxX = Math.max(...allX, 1);
      const minX = Math.min(0, ...allX);
      const pad = (maxX - minX) * 0.17;
      const xRange = data?.xRange || [Number(Math.max(0, minX - pad * 0.2).toFixed(2)), Number((maxX + pad).toFixed(2))];
      const traces = [
        {
          name: data?.rangeName || "估值 / 合约区间",
          type: "bar",
          orientation: "h",
          y: labels,
          base: lows,
          x: spans,
          marker: {
            color: ctx.theme.isDark ? "rgba(96,165,250,0.22)" : "rgba(30,64,175,0.16)",
            line: { color: tok.secondary, width: 1.5 }
          },
          hovertemplate: "%{y}<extra></extra>"
        }
      ];
      const annotations = [];
      rev.forEach((r, i) => {
        annotations.push({
          x: lows[i],
          y: labels[i],
          xanchor: "right",
          xshift: -5,
          text: fmtNum(lows[i], fmt),
          showarrow: false,
          font: { size: 10.5, color: pal.mutedText }
        });
        annotations.push({
          x: highs[i],
          y: labels[i],
          xanchor: "left",
          xshift: 5,
          text: `<b>${fmtNum(highs[i], fmt)}</b>`,
          showarrow: false,
          font: { size: 10.5, color: pal.textColor }
        });
      });
      const act = rev.filter((r) => r.actual !== undefined);
      if (act.length) {
        traces.push({
          name: data?.actualName || "中枢 / 当前实绩",
          type: "scatter",
          mode: "markers",
          y: act.map((r) => r.label),
          x: act.map((r) => Number(r.actual)),
          marker: { size: 10, symbol: "circle", color: tok.pos, line: { color: pal.plotBg, width: 1.5 } }
        });
      }
      const spt = rev.filter((r) => r.spot !== undefined);
      if (spt.length) {
        traces.push({
          name: data?.spotName || "现货 / 边界锚",
          type: "scatter",
          mode: "markers",
          y: spt.map((r) => r.label),
          x: spt.map((r) => Number(r.spot)),
          marker: { size: 10, symbol: "diamond", color: tok.neg, line: { color: pal.plotBg, width: 1.5 } }
        });
      }
      const shapes = [];
      if (data?.ref?.x !== undefined) {
        const rx = Number(data.ref.x);
        shapes.push({
          type: "line",
          xref: "x",
          x0: rx,
          x1: rx,
          yref: "paper",
          y0: 0,
          y1: 1,
          line: { color: tok.primary, width: 1.5, dash: "dash" }
        });
        if (data.ref.label) {
          annotations.push({
            xref: "x",
            x: rx,
            xanchor: "left",
            xshift: 5,
            yref: "paper",
            y: 1,
            yanchor: "top",
            text: `<b>${data.ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10.5, color: pal.textColor }
          });
        }
      }
      return buildBasePlotly(traces, {
        xaxis: { type: "linear", range: xRange, showgrid: true, gridcolor: pal.gridColor },
        yaxis: { type: "category", showgrid: false, zeroline: false },
        annotations,
        shapes,
        margin: { l: 108, r: 24 }
      }, ctx, data?.title, data?.unit, data?.height);
    }
  },
  {
    id: "scenario-fan",
    summary: "Historical solid actuals branching into Bull / Base / Bear shaded forecast corridor.",
    requiredKeys: ["x", "hist", "bull", "base", "bear"],
    example: `title: 混合均价多空扇形走廊
unit: USD / GB
x: [2024A, 2025A, 2026E, 2027E, 2028E]
hist: [2.8, 4.0, 15.1, null, null]
bull: [null, null, 15.1, 20.0, 19.5]
base: [null, null, 15.1, 16.5, 11.5]
bear: [null, null, 15.1, 13.5, 6.4]`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x = data?.x || [];
      const hist = data?.hist || [];
      const bull = data?.bull || [];
      const base = data?.base || [];
      const bear = data?.bear || [];
      const fmt = data?.valFmt || "${:.1f}";
      const nums = [...hist, ...bull, ...base, ...bear, ...data?.extra?.y || []].filter((v) => v !== null && v !== undefined);
      const maxY = Math.max(...nums, 1);
      const yRange = data?.yRange || [0, Number((maxY * 1.18).toFixed(2))];
      const traces = [
        {
          name: data?.bullName || "多头情景",
          type: "scatter",
          mode: "lines+markers",
          x,
          y: bull,
          line: { color: tok.pos, width: 2.2, dash: "dash" },
          marker: { size: 6, color: tok.pos }
        },
        {
          name: data?.bearName || "空头情景",
          type: "scatter",
          mode: "lines+markers",
          x,
          y: bear,
          fill: "tonexty",
          fillcolor: ctx.theme.isDark ? "rgba(96,165,250,0.12)" : "rgba(30,64,175,0.08)",
          line: { color: tok.neg, width: 2.2, dash: "dash" },
          marker: { size: 6, color: tok.neg }
        },
        {
          name: data?.baseName || "基准路径",
          type: "scatter",
          mode: "lines+markers",
          x,
          y: base,
          line: { color: tok.secondary, width: 2.8 },
          marker: { size: 7.5, color: tok.secondary }
        },
        {
          name: data?.histName || "历史实绩",
          type: "scatter",
          mode: "lines+markers+text",
          x,
          y: hist,
          line: { color: tok.primary, width: 3.2 },
          marker: { size: 8.5, color: tok.primary, line: { color: pal.plotBg, width: 1.5 } },
          text: hist.map((v) => v !== null && v !== undefined ? fmtNum(Number(v), fmt) : ""),
          textposition: "top center",
          textfont: { size: 10.5, color: pal.textColor }
        }
      ];
      if (data?.extra && Array.isArray(data.extra.y)) {
        const ec = data.extra.color || tok.warn;
        traces.push({
          name: data.extra.name || "对比序列",
          type: "scatter",
          mode: "lines+markers",
          x,
          y: data.extra.y,
          line: { color: ec, width: 2.4, dash: data.extra.dash || "dot" },
          marker: { size: 7, color: ec }
        });
      }
      const annotations = [];
      const lastX = x[x.length - 1];
      for (const [lbl, arr, col] of [
        ["多头", bull, tok.pos],
        ["基准", base, tok.secondary],
        ["空头", bear, tok.neg]
      ]) {
        const lastV = arr[arr.length - 1];
        if (lastV !== null && lastV !== undefined) {
          annotations.push({
            x: lastX,
            y: Number(lastV),
            xanchor: "left",
            xshift: 8,
            text: `<b>${lbl} ${fmtNum(Number(lastV), fmt)}</b>`,
            showarrow: false,
            font: { size: 10.5, color: col }
          });
        }
      }
      return buildBasePlotly(traces, { yaxis: { range: yRange, tickprefix: data?.tickprefix ?? "$" }, annotations, margin: { r: 96 } }, ctx, data?.title, data?.unit, data?.height);
    }
  },
  {
    id: "hbar",
    summary: "Ordered horizontal bar chart for peer rankings, cost curves, or segment comparisons.",
    requiredKeys: ["items"],
    example: `title: 云厂商 AI Capex 对比
unit: USD Billions
items:
  - [Amazon, 105, em]
  - [Microsoft, 88]
  - [Google, 75]`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const rev = [...data?.items || []].reverse();
      const labels = rev.map((it) => String(Array.isArray(it) ? it[0] : it.label));
      const vals = rev.map((it) => Number(Array.isArray(it) ? it[1] : it.value));
      const colors = rev.map((it) => {
        const t = String((Array.isArray(it) ? it[2] : it.tone) || "").toLowerCase();
        if (t === "pos")
          return tok.pos;
        if (t === "neg")
          return tok.neg;
        if (t === "em")
          return tok.secondary;
        return pal.paleBar;
      });
      const maxV = Math.max(...vals.map(Math.abs), 1);
      const fmt = data?.valFmt;
      const trace = {
        type: "bar",
        orientation: "h",
        y: labels,
        x: vals,
        marker: { color: colors },
        text: vals.map((v) => fmtNum(v, fmt)),
        textposition: "outside",
        textfont: { size: 11, color: pal.textColor },
        showlegend: false
      };
      return buildBasePlotly([trace], {
        xaxis: { type: "linear", range: [0, Number((maxV * 1.18).toFixed(2))], showgrid: true, gridcolor: pal.gridColor },
        yaxis: { type: "category", showgrid: false, zeroline: false },
        margin: { l: 96, r: 36 }
      }, ctx, data?.title, data?.unit, data?.height);
    }
  },
  {
    id: "line",
    summary: "Clean multi-series trend line chart with endpoint or point callouts.",
    requiredKeys: ["x", "series"],
    example: `title: 毛利率趋势对比
unit: "%"
x: [24Q1, 24Q2, 24Q3, 24Q4]
series:
  - { name: 公司 A, y: [42, 46, 51, 55] }
  - { name: 公司 B, y: [35, 36, 38, 39] }`,
    compile(data, ctx) {
      const pal = ctx.theme.chartPalette;
      const x = data?.x || [];
      const series = data?.series || [];
      const traces = series.map((s, idx) => ({
        name: s.name,
        type: "scatter",
        mode: s.showLabels ? "lines+markers+text" : "lines+markers",
        x,
        y: s.y,
        line: { color: s.color || pal.colorway[idx % pal.colorway.length], width: 2.6, dash: s.dash || "solid" },
        marker: { size: 7 },
        text: s.showLabels ? (s.y || []).map((v) => fmtNum(v, data?.valFmt)) : undefined,
        textposition: "top center"
      }));
      return buildBasePlotly(traces, { yaxis: { ticksuffix: data?.ticksuffix || "", tickprefix: data?.tickprefix || "" } }, ctx, data?.title, data?.unit, data?.height);
    }
  },
  {
    id: "plotly",
    summary: "Universal raw Plotly escape hatch (`data` + `layout` YAML/JSON) automatically styled with active theme.",
    requiredKeys: ["data"],
    example: `title: 自定义散点象限图
unit: EV/Sales vs YoY Growth
data:
  - { type: scatter, mode: markers+text, x: [15, 32], y: [8, 18], text: [Peer A, Peer B] }`,
    compile(data, ctx) {
      return buildBasePlotly(Array.isArray(data?.data) ? data.data : [], data?.layout || {}, ctx, data?.title, data?.unit, data?.height);
    }
  }
];
function registerBuiltinCharts() {
  for (const c of BUILTIN_CHARTS) {
    ChartRegistry.register(c);
  }
}

// src/core/layouts.ts
var BUILTIN_LAYOUTS = [
  {
    id: "cover",
    name: "Flagship Cover",
    description: "Full-bleed flagship report cover with title, subtitle, KPI strip, and metadata.",
    slots: 1,
    cssClass: "ibd-layout-cover",
    slotDims: [{ widthPx: 1168, heightPx: 640 }],
    chromeless: true
  },
  {
    id: "single",
    name: "Full-Width Single Exhibit",
    description: "Single full-width chart, matrix, or table spanning 1184px.",
    slots: 1,
    cssClass: "ibd-layout-single",
    slotDims: [{ widthPx: 1184, heightPx: 460 }]
  },
  {
    id: "split-60-40",
    name: "Asymmetric 60 / 40 Split",
    description: "Primary exhibit on left (61.5%) + analytical KPI/KV commentary rail on right (36%).",
    slots: 2,
    cssClass: "ibd-layout-split-60-40",
    slotDims: [
      { widthPx: 728, heightPx: 460 },
      { widthPx: 426, heightPx: 460 }
    ]
  },
  {
    id: "split-56-44",
    name: "Asymmetric 56 / 44 Split",
    description: "Balanced split for chart left (55.5%) + dense table, matrix, or BarList right (42%).",
    slots: 2,
    cssClass: "ibd-layout-split-56-44",
    slotDims: [
      { widthPx: 657, heightPx: 460 },
      { widthPx: 497, heightPx: 460 }
    ]
  },
  {
    id: "split-50-50",
    name: "Symmetric Two Columns",
    description: "Equal 50 / 50 split for twin charts or before/after comparisons.",
    slots: 2,
    cssClass: "ibd-layout-split-50-50",
    slotDims: [
      { widthPx: 580, heightPx: 460 },
      { widthPx: 580, heightPx: 460 }
    ]
  },
  {
    id: "split-40-60",
    name: "Left Rail 40 / Right Exhibit 60",
    description: "Thesis/KPI rail on left (36%) + wide chart/table on right (61.5%).",
    slots: 2,
    cssClass: "ibd-layout-split-40-60",
    slotDims: [
      { widthPx: 426, heightPx: 460 },
      { widthPx: 728, heightPx: 460 }
    ]
  },
  {
    id: "top-bottom",
    name: "Stacked Top Main + Bottom Strip",
    description: "Upper main zone (e.g. split or chart) + lower full-width mechanism flow or signpost strip.",
    slots: 2,
    cssClass: "ibd-layout-top-bottom",
    slotDims: [
      { widthPx: 1184, heightPx: 335 },
      { widthPx: 1184, heightPx: 130 }
    ]
  },
  {
    id: "asym-flow",
    name: "60/40 Top + Full-Width Bottom Strip (3 Slots)",
    description: "Slot 1: Left chart (61.5%) | Slot 2: Right rail (36%) | Slot 3: Full-width bottom flow/signpost strip.",
    slots: 3,
    cssClass: "ibd-layout-asym-flow",
    slotDims: [
      { widthPx: 728, heightPx: 350 },
      { widthPx: 426, heightPx: 350 },
      { widthPx: 1184, heightPx: 105 }
    ]
  },
  {
    id: "pillars-3",
    name: "Three Thesis Pillars",
    description: "Three equal hairline-ruled vertical columns.",
    slots: 3,
    cssClass: "ibd-layout-pillars-3",
    slotDims: [
      { widthPx: 381, heightPx: 460 },
      { widthPx: 381, heightPx: 460 },
      { widthPx: 381, heightPx: 460 }
    ]
  },
  {
    id: "pillars-4",
    name: "Four Thesis Pillars",
    description: "Four equal hairline-ruled executive summary columns.",
    slots: 4,
    cssClass: "ibd-layout-pillars-4",
    slotDims: [
      { widthPx: 284, heightPx: 460 },
      { widthPx: 284, heightPx: 460 },
      { widthPx: 284, heightPx: 460 },
      { widthPx: 284, heightPx: 460 }
    ]
  },
  {
    id: "bento-2x2",
    name: "2×2 Analytical Grid",
    description: "Four-quadrant 2×2 grid for multi-chart or multi-dimension comparison.",
    slots: 4,
    cssClass: "ibd-layout-bento-2x2",
    slotDims: [
      { widthPx: 580, heightPx: 222 },
      { widthPx: 580, heightPx: 222 },
      { widthPx: 580, heightPx: 222 },
      { widthPx: 580, heightPx: 222 }
    ]
  }
];
function registerBuiltinLayouts() {
  for (const l of BUILTIN_LAYOUTS) {
    LayoutRegistry.register(l);
  }
}
function inferDefaultLayout(slotCount, isFirstSlide, hasCoverBlock) {
  if (hasCoverBlock || isFirstSlide && slotCount === 1) {
    return hasCoverBlock ? "cover" : "single";
  }
  if (slotCount === 1)
    return "single";
  if (slotCount === 2)
    return "split-56-44";
  if (slotCount === 3)
    return "pillars-3";
  if (slotCount === 4)
    return "pillars-4";
  return "single";
}

// src/core/themes.ts
var BASE_FONTS = {
  fontSans: '"Inter", "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
  fontMono: '"JetBrains Mono", "SF Mono", Menlo, Monaco, Consolas, monospace'
};
var GS_LIGHT_THEME = {
  id: "gs-light",
  name: "Goldman / Institutional Light",
  description: "Crisp white paper, Prussian Navy headers, hairline dividers, dark flagship cover (default).",
  isDark: false,
  tokens: {
    ...BASE_FONTS,
    canvas: "#FFFFFF",
    surface: "#FFFFFF",
    subtle: "#F8FAFC",
    tint: "#F1F5F9",
    coverBg: "linear-gradient(155deg, #09172C 0%, #0F2544 65%, #153259 100%)",
    coverText: "#FFFFFF",
    coverSub: "#CBD5E1",
    coverAccent: "#93C5FD",
    primary: "#0B1F3A",
    secondary: "#1E40AF",
    sky: "#0284C7",
    ink: "#0F172A",
    body: "#334155",
    muted: "#64748B",
    rule: "#CBD5E1",
    hairline: "#E2E8F0",
    pos: "#0F766E",
    posBg: "#F0FDFA",
    posBorder: "#99F6E4",
    neg: "#B91C1C",
    negBg: "#FEF2F2",
    negBorder: "#FECACA",
    warn: "#B45309",
    warnBg: "#FFFBEB",
    warnBorder: "#FDE68A"
  },
  chartPalette: {
    colorway: ["#0B1F3A", "#2563EB", "#0F766E", "#0284C7", "#94A3B8", "#D97706", "#B91C1C"],
    plotBg: "#FFFFFF",
    gridColor: "#E2E8F0",
    axisColor: "#94A3B8",
    textColor: "#0F172A",
    mutedText: "#64748B",
    paleBar: "#CBD5E1",
    hoverBg: "#0B1F3A",
    hoverText: "#FFFFFF",
    badgeBg: "rgba(255,255,255,0.92)"
  }
};
var MS_EDITORIAL_THEME = {
  id: "ms-editorial",
  name: "Morgan / FT Editorial Paper",
  description: "Soft warm-cool slate paper (#F8FAFC) with deep indigo-teal editorial contrast for extended reading.",
  isDark: false,
  tokens: {
    ...BASE_FONTS,
    canvas: "#F8FAFC",
    surface: "#FFFFFF",
    subtle: "#F1F5F9",
    tint: "#E2E8F0",
    coverBg: "linear-gradient(155deg, #0F172A 0%, #1E293B 100%)",
    coverText: "#F8FAFC",
    coverSub: "#CBD5E1",
    coverAccent: "#5EEAD4",
    primary: "#0F172A",
    secondary: "#0F766E",
    sky: "#0369A1",
    ink: "#0F172A",
    body: "#334155",
    muted: "#64748B",
    rule: "#CBD5E1",
    hairline: "#E2E8F0",
    pos: "#0D9488",
    posBg: "#F0FDFA",
    posBorder: "#99F6E4",
    neg: "#BE123C",
    negBg: "#FFF1F2",
    negBorder: "#FECDD3",
    warn: "#B45309",
    warnBg: "#FFFBEB",
    warnBorder: "#FDE68A"
  },
  chartPalette: {
    colorway: ["#0F172A", "#0F766E", "#0369A1", "#2563EB", "#94A3B8", "#D97706", "#BE123C"],
    plotBg: "#FFFFFF",
    gridColor: "#E2E8F0",
    axisColor: "#94A3B8",
    textColor: "#0F172A",
    mutedText: "#64748B",
    paleBar: "#CBD5E1",
    hoverBg: "#0F172A",
    hoverText: "#FFFFFF",
    badgeBg: "rgba(255,255,255,0.92)"
  }
};
var DARK_BOARDROOM_THEME = {
  id: "dark-boardroom",
  name: "Executive Dark Boardroom",
  description: "High-contrast obsidian-slate boardroom theme with synchronized dark Plotly chart surfaces.",
  isDark: true,
  tokens: {
    ...BASE_FONTS,
    canvas: "#0B1220",
    surface: "#111C2E",
    subtle: "#162338",
    tint: "#1E2F4A",
    coverBg: "linear-gradient(155deg, #060B14 0%, #0F1E36 100%)",
    coverText: "#F8FAFC",
    coverSub: "#94A3B8",
    coverAccent: "#60A5FA",
    primary: "#F1F5F9",
    secondary: "#60A5FA",
    sky: "#38BDF8",
    ink: "#F8FAFC",
    body: "#CBD5E1",
    muted: "#94A3B8",
    rule: "#334155",
    hairline: "#1E293B",
    pos: "#34D399",
    posBg: "rgba(16, 185, 129, 0.14)",
    posBorder: "rgba(52, 211, 153, 0.35)",
    neg: "#FB7185",
    negBg: "rgba(244, 63, 94, 0.15)",
    negBorder: "rgba(251, 113, 133, 0.35)",
    warn: "#FBBF24",
    warnBg: "rgba(245, 158, 11, 0.15)",
    warnBorder: "rgba(251, 191, 36, 0.35)"
  },
  chartPalette: {
    colorway: ["#60A5FA", "#34D399", "#38BDF8", "#A78BFA", "#64748B", "#FBBF24", "#FB7185"],
    plotBg: "#111C2E",
    gridColor: "#1E293B",
    axisColor: "#475569",
    textColor: "#E2E8F0",
    mutedText: "#94A3B8",
    paleBar: "#475569",
    hoverBg: "#F8FAFC",
    hoverText: "#0F172A",
    badgeBg: "rgba(17,28,46,0.92)"
  }
};
function registerBuiltinThemes() {
  ThemeRegistry.register(GS_LIGHT_THEME);
  ThemeRegistry.register(MS_EDITORIAL_THEME);
  ThemeRegistry.register(DARK_BOARDROOM_THEME);
}
function themeToCssVars(theme) {
  const t = theme.tokens;
  return {
    "--ibd-canvas": t.canvas,
    "--ibd-surface": t.surface,
    "--ibd-subtle": t.subtle,
    "--ibd-tint": t.tint,
    "--ibd-cover-bg": t.coverBg,
    "--ibd-cover-text": t.coverText,
    "--ibd-cover-sub": t.coverSub,
    "--ibd-cover-accent": t.coverAccent,
    "--ibd-primary": t.primary,
    "--ibd-secondary": t.secondary,
    "--ibd-sky": t.sky,
    "--ibd-ink": t.ink,
    "--ibd-body": t.body,
    "--ibd-muted": t.muted,
    "--ibd-rule": t.rule,
    "--ibd-hairline": t.hairline,
    "--ibd-pos": t.pos,
    "--ibd-pos-bg": t.posBg,
    "--ibd-pos-border": t.posBorder,
    "--ibd-neg": t.neg,
    "--ibd-neg-bg": t.negBg,
    "--ibd-neg-border": t.negBorder,
    "--ibd-warn": t.warn,
    "--ibd-warn-bg": t.warnBg,
    "--ibd-warn-border": t.warnBorder,
    "--ibd-font-sans": t.fontSans,
    "--ibd-font-mono": t.fontMono
  };
}

// src/core/parser.ts
var bootstrapped = false;
function ensureBuiltinsRegistered() {
  if (bootstrapped)
    return;
  bootstrapped = true;
  registerBuiltinThemes();
  registerBuiltinLayouts();
  registerBuiltinBlocks();
  registerBuiltinCharts();
}
var BANNED_METAPHORS = [
  "裂痕",
  "冰山",
  "阵痛",
  "三级跳",
  "真相",
  "之谜",
  "潜台词",
  "跨期落笔",
  "孤岛",
  "手术",
  "调节阀"
];
function parseTone(raw) {
  if (!raw)
    return "neutral";
  const s = raw.toLowerCase().trim();
  if (s === "neg" || s === "bad" || s === "red" || s === "alert")
    return "neg";
  if (s === "pos" || s === "ok" || s === "teal")
    return "pos";
  if (s === "warn" || s === "amber")
    return "warn";
  if (s === "em" || s === "cobalt" || s === "blue")
    return "em";
  return "neutral";
}
function normalizeFlowTupleLine(line) {
  const m = /^([ \t]*-\s*)\[(.*)\][ \t]*$/.exec(line);
  if (!m)
    return line;
  const [, prefix, inner] = m;
  if (inner.includes("{") || inner.includes("}"))
    return line;
  const items = [];
  let cur = "";
  let quote = null;
  let sqDepth = 0;
  for (let i = 0;i < inner.length; i++) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (ch === quote && inner[i - 1] !== "\\")
        quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === "[") {
      sqDepth++;
      cur += ch;
      continue;
    }
    if (ch === "]" && sqDepth > 0) {
      sqDepth--;
      cur += ch;
      continue;
    }
    if (ch === "," && sqDepth === 0) {
      items.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  items.push(cur.trim());
  const safeItems = items.map((it) => {
    if (!it)
      return '""';
    if (it.startsWith('"') && it.endsWith('"') || it.startsWith("'") && it.endsWith("'"))
      return it;
    if (/^(?:true|false|null|-?\d+(?:\.\d+)?)$/i.test(it))
      return it;
    if (/[:\[\]%@&*#|>!]/.test(it)) {
      return JSON.stringify(it);
    }
    return it;
  });
  return `${prefix}[${safeItems.join(", ")}]`;
}
function parseAgentYaml(rawYaml) {
  const normalized = rawYaml.split(`
`).map((ln) => normalizeFlowTupleLine(ln)).join(`
`);
  return import_yaml.default.parse(normalized) ?? {};
}
function defaultTagForTone(tone) {
  if (tone === "neg")
    return "风险 / 瓶颈";
  if (tone === "pos")
    return "核心验证";
  if (tone === "warn")
    return "关键观察";
  return "核心推论";
}
function parseDeck(rawMarkdown) {
  ensureBuiltinsRegistered();
  const normalized = rawMarkdown.replace(/\r\n/g, `
`);
  let frontmatter = {};
  let body = normalized;
  let bodyStartLine = 1;
  const fmMatch = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalized);
  if (fmMatch) {
    try {
      frontmatter = import_yaml.default.parse(fmMatch[1]) || {};
    } catch {
      frontmatter = {};
    }
    body = normalized.slice(fmMatch[0].length);
    bodyStartLine = fmMatch[0].split(`
`).length;
  }
  const lines = body.split(`
`);
  const rawSlides = [];
  let curLines = [];
  let curStart = bodyStartLine;
  let fenceMarker = null;
  for (let i = 0;i < lines.length; i++) {
    const ln = lines[i];
    const fMatch = /^([ \t]*)(`{3,}|~{3,})/.exec(ln);
    if (fMatch) {
      const marker = fMatch[2][0].repeat(fMatch[2].length);
      if (!fenceMarker)
        fenceMarker = marker;
      else if (ln.trim().startsWith(fenceMarker[0].repeat(fenceMarker.length)) && ln.trim().replace(/[`~]/g, "") === "") {
        fenceMarker = null;
      }
    }
    if (!fenceMarker && ln.trim() === "---") {
      if (curLines.join(`
`).trim().length > 0 || rawSlides.length > 0) {
        rawSlides.push({ text: curLines.join(`
`), startLine: curStart });
      }
      curLines = [];
      curStart = bodyStartLine + i + 1;
      continue;
    }
    curLines.push(ln);
  }
  if (curLines.join(`
`).trim().length > 0) {
    rawSlides.push({ text: curLines.join(`
`), startLine: curStart });
  }
  const slides = rawSlides.map((rs, idx) => parseSlide(rs.text, idx, rs.startLine));
  return {
    frontmatter,
    isDeck: Boolean(frontmatter.deck === true || frontmatter.slides === "ib-deck"),
    themeId: String(frontmatter.theme || "gs-light"),
    aspect: String(frontmatter.aspect || "16:9"),
    slides
  };
}
function parseSlide(slideText, index, startLine) {
  let mainText = slideText;
  let notes;
  const noteMatch = /\nnote:\s*\n([\s\S]*)$/i.exec(slideText);
  if (noteMatch) {
    mainText = slideText.slice(0, noteMatch.index);
    notes = noteMatch[1].trim();
  }
  const lines = mainText.split(`
`);
  let explicitLayout = "";
  let trackerLeft;
  let trackerRight;
  let title;
  let subtitle;
  let takeaway;
  let sourceLeft;
  let sourceRight;
  const contentLines = [];
  let inFence = null;
  for (let i = 0;i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = startLine + i;
    const trimmed = ln.trim();
    const fm = /^([ \t]*)(`{3,}|~{3,})/.exec(ln);
    if (fm) {
      const m = fm[2];
      if (!inFence)
        inFence = m;
      else if (trimmed.startsWith(inFence[0].repeat(inFence.length)) && trimmed.replace(/[`~]/g, "") === "") {
        inFence = null;
      }
      contentLines.push({ text: ln, line: lineNo });
      continue;
    }
    if (inFence) {
      contentLines.push({ text: ln, line: lineNo });
      continue;
    }
    const dirMatch = /^@([a-zA-Z-]+)(?:\[([^\]]+)\])?:\s*(.+)$/.exec(trimmed);
    if (dirMatch) {
      const [, rawKey, bracketArg, val] = dirMatch;
      const key = rawKey.toLowerCase();
      if (key === "layout") {
        explicitLayout = val.trim();
        continue;
      }
      if (key === "tracker") {
        const parts = val.split("|").map((s) => s.trim());
        trackerLeft = parts[0];
        trackerRight = parts[1];
        continue;
      }
      if (key === "subtitle") {
        subtitle = val.trim();
        continue;
      }
      if (key === "source") {
        const parts = val.split("|").map((s) => s.trim());
        sourceLeft = parts[0];
        sourceRight = parts[1];
        continue;
      }
      if (key === "takeaway" || key === "sowhat") {
        let tone = "neutral";
        let customTag = "";
        if (bracketArg) {
          const bParts = bracketArg.split("|").map((s) => s.trim());
          const maybeTone = parseTone(bParts[0]);
          if (maybeTone !== "neutral" || ["neutral"].includes(bParts[0].toLowerCase())) {
            tone = maybeTone;
            customTag = bParts[1] || "";
          } else {
            customTag = bParts[0];
          }
        }
        takeaway = {
          tone,
          tag: customTag || defaultTagForTone(tone),
          text: val.trim()
        };
        continue;
      }
    }
    if (!title && contentLines.every((c) => c.text.trim() === "") && /^##\s+(.+)$/.test(trimmed)) {
      title = trimmed.replace(/^##\s+/, "").trim();
      continue;
    }
    contentLines.push({ text: ln, line: lineNo });
  }
  const rawSlots = [[]];
  let slotFence = null;
  for (const item of contentLines) {
    const trimmed = item.text.trim();
    const fm = /^([ \t]*)(`{3,}|~{3,})/.exec(item.text);
    if (fm) {
      if (!slotFence)
        slotFence = fm[2];
      else if (trimmed.startsWith(slotFence[0].repeat(slotFence.length)) && trimmed.replace(/[`~]/g, "") === "") {
        slotFence = null;
      }
    }
    if (!slotFence && trimmed === "+++") {
      rawSlots.push([]);
      continue;
    }
    rawSlots[rawSlots.length - 1].push(item);
  }
  const slots = rawSlots.map((slotLines) => parseSlotItems(slotLines));
  const hasCoverBlock = slots.some((sl) => sl.some((it) => it.kind === "block" && it.blockType === "cover"));
  const layoutId = explicitLayout || inferDefaultLayout(slots.length, index === 0, hasCoverBlock);
  return {
    index,
    label: `P${index + 1}`,
    startLine,
    layoutId,
    explicitLayout: Boolean(explicitLayout),
    trackerLeft,
    trackerRight,
    title,
    subtitle,
    takeaway,
    sourceLeft,
    sourceRight,
    notes,
    slots
  };
}
function parseSlotItems(lines) {
  const items = [];
  let mdBuf = [];
  let mdStart = lines[0]?.line || 1;
  const flushMd = () => {
    const joined = mdBuf.join(`
`).trim();
    if (joined)
      items.push({ kind: "markdown", raw: joined, line: mdStart });
    mdBuf = [];
  };
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i].text;
    const fenceOpen = /^[ \t]*(`{3,}|~{3,})([^\n]*)$/.exec(ln);
    if (fenceOpen) {
      const marker = fenceOpen[1];
      const info = fenceOpen[2].trim();
      const blockMatch = /^(?:block:|ib-)([a-zA-Z0-9_-]+)$/i.exec(info);
      const chartMatch = /^(?:chart:)([a-zA-Z0-9_-]+)$/i.exec(info);
      const rawPlotly = /^plotly$/i.test(info);
      if (blockMatch || chartMatch || rawPlotly) {
        flushMd();
        const blockStartLine = lines[i].line;
        i++;
        const inner = [];
        while (i < lines.length) {
          const cur = lines[i].text.trim();
          if (cur.startsWith(marker[0].repeat(marker.length)) && cur.replace(/[`~]/g, "") === "") {
            i++;
            break;
          }
          inner.push(lines[i].text);
          i++;
        }
        const rawYaml = inner.join(`
`);
        let parsed = null;
        let parseError;
        try {
          parsed = parseAgentYaml(rawYaml);
        } catch (err) {
          parseError = err?.message ? String(err.message).split(`
`)[0] : String(err);
        }
        if (blockMatch) {
          items.push({
            kind: "block",
            blockType: blockMatch[1].toLowerCase(),
            rawYaml,
            parsed,
            parseError,
            line: blockStartLine
          });
        } else {
          const cType = rawPlotly ? "plotly" : chartMatch[1].toLowerCase();
          items.push({
            kind: "chart",
            chartType: cType,
            rawYaml,
            parsed,
            parseError,
            line: blockStartLine
          });
        }
        mdStart = lines[i]?.line || blockStartLine;
        continue;
      }
    }
    if (mdBuf.length === 0)
      mdStart = lines[i].line;
    mdBuf.push(ln);
    i++;
  }
  flushMd();
  return items;
}
function validateDeck(deck) {
  ensureBuiltinsRegistered();
  const diags = [];
  if (!deck.isDeck) {
    diags.push({
      severity: "WARN",
      code: "MISSING_DECK_FLAG",
      location: "Frontmatter",
      message: "Frontmatter does not set `deck: true`; Obsidian will open this file as a regular note instead of IB Deck view.",
      fix: "Add `deck: true` to YAML frontmatter."
    });
  }
  if (!ThemeRegistry.has(deck.themeId)) {
    diags.push({
      severity: "ERROR",
      code: "UNKNOWN_THEME",
      location: "Frontmatter",
      message: `Unknown theme identifier \`${deck.themeId}\`.`,
      fix: `Use a registered theme ID: ${ThemeRegistry.ids().join(", ")}.`
    });
  }
  for (const sl of deck.slides) {
    const layout = LayoutRegistry.get(sl.layoutId);
    if (!layout) {
      diags.push({
        severity: "ERROR",
        code: "UNKNOWN_LAYOUT",
        location: `${sl.label} (L${sl.startLine})`,
        message: `Unknown layout identifier \`@layout: ${sl.layoutId}\`.`,
        fix: `Use a registered layout ID: ${LayoutRegistry.ids().join(", ")}.`
      });
    } else if (sl.slots.length > layout.slots) {
      diags.push({
        severity: "ERROR",
        code: "SLOT_COUNT_OVERFLOW",
        location: `${sl.label} (L${sl.startLine})`,
        message: `Layout \`${layout.id}\` accepts ${layout.slots} slot(s), but slide defines ${sl.slots.length} \`+++\` slots.`,
        fix: `Remove extra \`+++\` divider or switch \`@layout\` to a ${sl.slots.length}-slot layout.`
      });
    }
    if (layout && !layout.chromeless && !sl.title) {
      diags.push({
        severity: "WARN",
        code: "MISSING_ACTION_TITLE",
        location: `${sl.label} (L${sl.startLine})`,
        message: "Content slide has no `## Action Title` conclusion heading.",
        fix: "Add `## <Direct conclusion statement>` at the top of the slide."
      });
    }
    for (const txt of [sl.title, sl.takeaway?.text]) {
      if (!txt)
        continue;
      for (const word of BANNED_METAPHORS) {
        if (txt.includes(word)) {
          diags.push({
            severity: "WARN",
            code: "BANNED_METAPHOR",
            location: sl.label,
            message: `Found dramatic media phrasing 「${word}」.`,
            fix: "Rewrite in plain institutional research language."
          });
        }
      }
    }
    sl.slots.forEach((slotItems, sIdx) => {
      const locBase = `${sl.label} S${sIdx + 1}`;
      for (const it of slotItems) {
        if (it.kind === "markdown") {
          for (const word of BANNED_METAPHORS) {
            if (it.raw.includes(word)) {
              diags.push({
                severity: "WARN",
                code: "BANNED_METAPHOR",
                location: `${locBase} (L${it.line})`,
                message: `Found dramatic media phrasing 「${word}」.`,
                fix: "Rewrite in plain institutional research language."
              });
            }
          }
          for (const ln of it.raw.split(`
`)) {
            const bm = /^[-*]\s+(.+)$/.exec(ln.trim());
            if (bm) {
              const plain = bm[1].replace(/\*\*|\*|\[[^\]]+\]/g, "");
              let w = 0;
              for (const ch of plain)
                w += ch.charCodeAt(0) > 127 ? 1 : 0.55;
              if (w > 54) {
                diags.push({
                  severity: "WARN",
                  code: "PROSE_BULLET_TOO_LONG",
                  location: `${locBase} (L${it.line})`,
                  message: `Bullet is ${Math.round(w)} CJK-equiv chars; avoid essay prose inside slides.`,
                  fix: "Condense to `**Anchor**：<=32 char phrase` or use `block:kv` / `block:flow` / `block:barlist`."
                });
                break;
              }
            }
          }
        } else if (it.kind === "block") {
          if (it.parseError) {
            diags.push({
              severity: "ERROR",
              code: "YAML_PARSE_ERROR",
              location: `${locBase} block:${it.blockType} (L${it.line})`,
              message: `YAML parse error: ${it.parseError}`,
              fix: "Quote values containing `: ` or leading `@` / `%` / `$` if needed."
            });
            continue;
          }
          const spec = BlockRegistry.get(it.blockType);
          if (!spec) {
            diags.push({
              severity: "ERROR",
              code: "UNKNOWN_BLOCK",
              location: `${locBase} (L${it.line})`,
              message: `Unknown semantic block \`block:${it.blockType}\`.`,
              fix: `Available blocks: ${BlockRegistry.ids().join(", ")}.`
            });
            continue;
          }
          for (const req of spec.requiredKeys || []) {
            if (it.parsed?.[req] === undefined) {
              diags.push({
                severity: "ERROR",
                code: "MISSING_BLOCK_KEY",
                location: `${locBase} block:${it.blockType} (L${it.line})`,
                message: `\`block:${it.blockType}\` requires key \`${req}\`.`,
                fix: `Add \`${req}:\` to this block.`
              });
            }
          }
        } else if (it.kind === "chart") {
          if (it.parseError) {
            diags.push({
              severity: "ERROR",
              code: "YAML_PARSE_ERROR",
              location: `${locBase} chart:${it.chartType} (L${it.line})`,
              message: `YAML parse error: ${it.parseError}`,
              fix: "Fix YAML indentation or quote special strings."
            });
            continue;
          }
          const spec = ChartRegistry.get(it.chartType);
          if (!spec) {
            diags.push({
              severity: "ERROR",
              code: "UNKNOWN_CHART",
              location: `${locBase} (L${it.line})`,
              message: `Unknown chart identifier \`chart:${it.chartType}\`.`,
              fix: `Available charts: ${ChartRegistry.ids().join(", ")}.`
            });
            continue;
          }
          for (const req of spec.requiredKeys || []) {
            if (it.parsed?.[req] === undefined) {
              diags.push({
                severity: "ERROR",
                code: "MISSING_CHART_KEY",
                location: `${locBase} chart:${it.chartType} (L${it.line})`,
                message: `\`chart:${it.chartType}\` requires key \`${req}\`.`,
                fix: `Add \`${req}:\` to this chart block.`
              });
            }
          }
        }
      }
    });
  }
  return diags;
}

// src/core/compiler.ts
function compileDeck(deck, themeOverride) {
  ensureBuiltinsRegistered();
  const diagnostics = validateDeck(deck);
  const themeId = themeOverride || deck.themeId;
  const theme = ThemeRegistry.get(themeId) || GS_LIGHT_THEME;
  const vars = themeToCssVars(theme);
  const cssVarsStyle = Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";");
  const charts = [];
  const totalSlides = deck.slides.length;
  const slidesHtml = deck.slides.map((sl) => compileSlide(sl, totalSlides, theme, charts));
  return {
    theme,
    cssVarsStyle,
    slidesHtml,
    charts,
    diagnostics
  };
}
function compileSlide(slide, totalSlides, theme, charts) {
  const layout = LayoutRegistry.get(slide.layoutId) || LayoutRegistry.get("single");
  const hasTakeaway = Boolean(slide.takeaway);
  const slotHtmls = slide.slots.slice(0, layout.slots).map((slotItems, sIdx) => {
    const slotDim = layout.slotDims[sIdx] || layout.slotDims[0];
    const ctx = {
      theme,
      slotDim,
      hasTakeaway,
      slideIndex: slide.index,
      slotIndex: sIdx
    };
    const innerParts = slotItems.map((item, itemIdx) => {
      if (item.kind === "markdown") {
        return `<div class="ibd-md">${renderMarkdown(item.raw)}</div>`;
      }
      if (item.kind === "block") {
        if (item.parseError) {
          return `<div class="ibd-err">YAML Error in block:${escapeHtml(item.blockType)} — ${escapeHtml(item.parseError)}</div>`;
        }
        const bSpec = BlockRegistry.get(item.blockType);
        if (!bSpec) {
          return `<div class="ibd-err">Unknown block:${escapeHtml(item.blockType)}</div>`;
        }
        return bSpec.renderHtml(item.parsed, ctx);
      }
      if (item.kind === "chart") {
        if (item.parseError) {
          return `<div class="ibd-err">YAML Error in chart:${escapeHtml(item.chartType)} — ${escapeHtml(item.parseError)}</div>`;
        }
        const cSpec = ChartRegistry.get(item.chartType);
        if (!cSpec) {
          return `<div class="ibd-err">Unknown chart:${escapeHtml(item.chartType)}</div>`;
        }
        const compiled = cSpec.compile(item.parsed, ctx);
        const domId = `ibd-plot-${slide.index}-${sIdx}-${itemIdx}`;
        charts.push({
          domId,
          slideLabel: slide.label,
          slotIndex: sIdx + 1,
          spec: compiled
        });
        const plotDiv = `<div id="${domId}" class="ibd-plot" style="width:100%;height:${compiled.heightPx}px;"></div>`;
        if (compiled.title || compiled.unit) {
          return `<div class="ibd-exhibit">
            <div class="ibd-exhibit-hd">
              <span class="ibd-exhibit-title">${renderInline(compiled.title || "")}</span>
              <span class="ibd-exhibit-unit">${renderInline(compiled.unit || "")}</span>
            </div>
            ${plotDiv}
          </div>`;
        }
        return plotDiv;
      }
      return "";
    });
    return `<div class="ibd-slot ibd-slot-${sIdx + 1}">${innerParts.join(`
`)}</div>`;
  });
  if (layout.chromeless) {
    return `<section class="ibd-slide is-chromeless" data-slide="${slide.label}" data-index="${slide.index}">
      <div class="ibd-workspace ${layout.cssClass}">${slotHtmls.join(`
`)}</div>
      <span class="ibd-pagenum is-on-cover">${slide.index + 1} / ${totalSlides}</span>
    </section>`;
  }
  const trackerHtml = slide.trackerLeft || slide.trackerRight ? `<div class="ibd-tracker">
          <span class="ibd-tracker-l">${renderInline(slide.trackerLeft || "")}</span>
          <span class="ibd-tracker-r">${renderInline(slide.trackerRight || "")}</span>
        </div>` : "";
  const titleHtml = slide.title ? `<h2 class="ibd-action-title">${renderInline(slide.title)}</h2>` : "";
  const subHtml = slide.subtitle ? `<div class="ibd-subtitle">${renderInline(slide.subtitle)}</div>` : "";
  const takeawayHtml = slide.takeaway ? `<div class="ibd-sowhat${slide.takeaway.tone !== "neutral" ? ` is-${slide.takeaway.tone}` : ""}">
        <span class="ibd-sowhat-tag">${escapeHtml(slide.takeaway.tag)}</span>
        <span class="ibd-sowhat-txt">${renderInline(slide.takeaway.text)}</span>
      </div>` : "";
  const footerHtml = `<footer class="ibd-footer">
    <span class="ibd-footer-src">${slide.sourceLeft ? `资料来源：${renderInline(slide.sourceLeft)}` : ""}</span>
    <span class="ibd-footer-right">
      ${slide.sourceRight ? `<span class="ibd-footer-note">${renderInline(slide.sourceRight)}</span>` : ""}
      <span class="ibd-pagenum">${slide.index + 1} / ${totalSlides}</span>
    </span>
  </footer>`;
  return `<section class="ibd-slide" data-slide="${slide.label}" data-index="${slide.index}">
    <header class="ibd-header">
      ${trackerHtml}
      ${titleHtml}
      ${subHtml}
    </header>
    <div class="ibd-workspace ${layout.cssClass}">
      ${slotHtmls.join(`
`)}
    </div>
    ${takeawayHtml}
    ${footerHtml}
  </section>`;
}

// src/obsidian/view.ts
var import_obsidian = require("obsidian");

// src/obsidian/exporter.ts
var PLOTLY_CDN = "https://cdn.plot.ly/plotly-2.35.2.min.js";
function buildStandaloneHtml(title, compiled, pluginCss) {
  const shells = compiled.slidesHtml.map((sHtml, i) => `<div class="ibd-slide-shell${i === 0 ? " is-current" : ""}">${sHtml}</div>`).join(`
`);
  const chartsJson = JSON.stringify(compiled.charts.map((c) => ({
    domId: c.domId,
    data: c.spec.data,
    layout: c.spec.layout,
    config: c.spec.config
  }))).replace(/<\//g, "<\\/");
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <script src="${PLOTLY_CDN}"></script>
  <style>
    html, body { margin: 0; padding: 0; height: 100%; background: #EEF2F6; }
    ${pluginCss}
    @media print {
      .ibd-toolbar { display: none !important; }
      .ibd-stage { display: block !important; padding: 0 !important; overflow: visible !important; background: #FFF !important; }
      .ibd-slide-shell { display: block !important; margin: 0 !important; }
    }
  </style>
</head>
<body>
  <div class="ibd-view-root" style="${compiled.cssVarsStyle}; --ibd-scale: 0.9;">
    <div class="ibd-toolbar">
      <div class="ibd-toolbar-group">
        <span class="ibd-toolbar-title">${escapeHtml(title)}</span>
      </div>
      <div class="ibd-toolbar-group">
        <button class="ibd-btn is-active" id="btn-scroll">画册连读</button>
        <button class="ibd-btn" id="btn-present">单页演示 (←/→)</button>
        <button class="ibd-btn" onclick="window.print()">打印 / 导出 PDF</button>
      </div>
    </div>
    <div class="ibd-stage" id="stage">
      ${shells}
    </div>
  </div>
  <script>
    const CHARTS = ${chartsJson};
    const root = document.querySelector(".ibd-view-root");
    const stage = document.getElementById("stage");
    const shells = [...document.querySelectorAll(".ibd-slide-shell")];
    let present = false;
    let cur = 0;

    function updateScale() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const s = present
        ? Math.min((w - 32) / 1280, (h - 24) / 720)
        : Math.min(1.0, Math.max(0.4, (w - 48) / 1280));
      root.style.setProperty("--ibd-scale", s.toFixed(4));
    }

    function setSlide(idx) {
      cur = Math.max(0, Math.min(shells.length - 1, idx));
      shells.forEach((el, i) => el.classList.toggle("is-current", i === cur));
    }

    document.getElementById("btn-scroll").onclick = () => {
      present = false;
      stage.classList.remove("is-present");
      document.getElementById("btn-scroll").classList.add("is-active");
      document.getElementById("btn-present").classList.remove("is-active");
      updateScale();
    };
    document.getElementById("btn-present").onclick = () => {
      present = true;
      stage.classList.add("is-present");
      document.getElementById("btn-present").classList.add("is-active");
      document.getElementById("btn-scroll").classList.remove("is-active");
      setSlide(cur);
      updateScale();
    };
    window.addEventListener("keydown", (e) => {
      if (!present) return;
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); setSlide(cur + 1); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); setSlide(cur - 1); }
      if (e.key === "Escape") document.getElementById("btn-scroll").click();
    });
    window.addEventListener("resize", updateScale);
    window.addEventListener("load", () => {
      updateScale();
      for (const c of CHARTS) {
        const el = document.getElementById(c.domId);
        if (el && window.Plotly) Plotly.newPlot(el, c.data, c.layout, c.config);
      }
    });
  </script>
</body>
</html>`;
}

// src/obsidian/view.ts
var VIEW_TYPE_IB_DECK = "ib-deck";
var PLOTLY_CDN2 = "https://cdn.plot.ly/plotly-2.35.2.min.js";
var plotlyPromise = null;
async function ensurePlotly(app) {
  const win = window;
  if (win.__ibDeckPlotly)
    return win.__ibDeckPlotly;
  if (win.Plotly && win.Plotly.newPlot) {
    win.__ibDeckPlotly = win.Plotly;
    return win.Plotly;
  }
  if (!plotlyPromise) {
    plotlyPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = PLOTLY_CDN2;
      script.async = true;
      script.onload = () => {
        if (win.Plotly) {
          win.__ibDeckPlotly = win.Plotly;
          resolve(win.Plotly);
        } else {
          resolve(app?.plugins?.plugins?.["obsidian-plotly"]?.Plotly || null);
        }
      };
      script.onerror = () => {
        resolve(app?.plugins?.plugins?.["obsidian-plotly"]?.Plotly || null);
      };
      document.head.appendChild(script);
    });
  }
  return plotlyPromise;
}

class IBDeckView extends import_obsidian.TextFileView {
  plugin;
  rawText = "";
  presentMode = false;
  currentSlide = 0;
  themeOverride = "";
  drawerOpen = false;
  rootEl;
  stageEl;
  drawerEl;
  badgeEl;
  resizeObserver = null;
  keyHandler = null;
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  getViewType() {
    return VIEW_TYPE_IB_DECK;
  }
  getDisplayText() {
    return this.file ? `${this.file.basename}` : "IB Deck";
  }
  getIcon() {
    return "presentation";
  }
  getViewData() {
    return this.rawText;
  }
  setViewData(data, _clear) {
    this.rawText = data;
    this.renderDeck();
  }
  clear() {
    this.rawText = "";
    if (this.stageEl)
      this.stageEl.empty();
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.style.padding = "0";
    this.contentEl.style.overflow = "hidden";
    this.rootEl = this.contentEl.createDiv({ cls: "ibd-view-root" });
    this.buildToolbar();
    this.drawerEl = this.rootEl.createDiv({ cls: "ibd-diag-drawer" });
    this.stageEl = this.rootEl.createDiv({ cls: "ibd-stage" });
    this.stageEl.addEventListener("click", (evt) => {
      const target = evt.target?.closest(".ibd-wikilink");
      if (target) {
        evt.preventDefault();
        const href = target.getAttribute("data-href");
        if (href) {
          this.app.workspace.openLinkText(href, this.file?.path || "", evt.metaKey || evt.ctrlKey);
        }
      }
    });
    this.resizeObserver = new ResizeObserver(() => this.updateScale());
    this.resizeObserver.observe(this.stageEl);
    this.keyHandler = (e) => {
      if (!this.presentMode)
        return;
      if (this.app.workspace.activeLeaf !== this.leaf)
        return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        this.goToSlide(this.currentSlide + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        this.goToSlide(this.currentSlide - 1);
      } else if (e.key === "Escape") {
        this.setPresentMode(false);
      }
    };
    window.addEventListener("keydown", this.keyHandler);
  }
  async onClose() {
    this.resizeObserver?.disconnect();
    if (this.keyHandler)
      window.removeEventListener("keydown", this.keyHandler);
  }
  buildToolbar() {
    const bar = this.rootEl.createDiv({ cls: "ibd-toolbar" });
    const left = bar.createDiv({ cls: "ibd-toolbar-group" });
    const right = bar.createDiv({ cls: "ibd-toolbar-group" });
    const btnScroll = left.createEl("button", { cls: "ibd-btn is-active", text: "画册连读" });
    const btnPresent = left.createEl("button", { cls: "ibd-btn", text: "单页演示" });
    btnScroll.onclick = () => {
      btnScroll.classList.add("is-active");
      btnPresent.classList.remove("is-active");
      this.setPresentMode(false);
    };
    btnPresent.onclick = () => {
      btnPresent.classList.add("is-active");
      btnScroll.classList.remove("is-active");
      this.setPresentMode(true);
    };
    const themeSelect = left.createEl("select", { cls: "ibd-select" });
    themeSelect.createEl("option", { value: "", text: "主题：跟随文档" });
    for (const t of ThemeRegistry.list()) {
      themeSelect.createEl("option", { value: t.id, text: `主题：${t.id}` });
    }
    themeSelect.onchange = () => {
      this.themeOverride = themeSelect.value;
      this.renderDeck();
    };
    this.badgeEl = left.createSpan({ cls: "ibd-status-badge is-ok", text: "✓ 校验通过" });
    this.badgeEl.onclick = () => {
      this.drawerOpen = !this.drawerOpen;
      this.drawerEl.classList.toggle("is-open", this.drawerOpen);
    };
    const btnSource = right.createEl("button", { cls: "ibd-btn", text: "编辑源码" });
    btnSource.onclick = () => {
      this.plugin.switchLeafToMarkdown(this.leaf);
    };
    const btnExportHtml = right.createEl("button", { cls: "ibd-btn", text: "导出 HTML" });
    btnExportHtml.onclick = () => {
      this.exportHtmlFile();
    };
    const btnPrint = right.createEl("button", { cls: "ibd-btn", text: "导出 PDF" });
    btnPrint.onclick = () => {
      this.printPdf();
    };
  }
  setPresentMode(on) {
    this.presentMode = on;
    this.stageEl.classList.toggle("is-present", on);
    if (on)
      this.goToSlide(this.currentSlide);
    this.updateScale();
  }
  goToSlide(idx) {
    const shells = Array.from(this.stageEl.querySelectorAll(".ibd-slide-shell"));
    if (!shells.length)
      return;
    this.currentSlide = Math.max(0, Math.min(shells.length - 1, idx));
    shells.forEach((el, i) => el.classList.toggle("is-current", i === this.currentSlide));
  }
  updateScale() {
    if (!this.stageEl || !this.rootEl)
      return;
    const w = this.stageEl.clientWidth;
    const h = this.stageEl.clientHeight;
    if (w <= 0)
      return;
    const scale = this.presentMode ? Math.min((w - 28) / 1280, Math.max(0.3, (h - 24) / 720)) : Math.min(1, Math.max(0.35, (w - 48) / 1280));
    this.rootEl.style.setProperty("--ibd-scale", scale.toFixed(4));
  }
  async renderDeck() {
    if (!this.stageEl || !this.rawText)
      return;
    const ast = parseDeck(this.rawText);
    const compiled = compileDeck(ast, this.themeOverride || undefined);
    for (const pair of compiled.cssVarsStyle.split(";")) {
      const [k, v] = pair.split(":");
      if (k && v)
        this.rootEl.style.setProperty(k.trim(), v.trim());
    }
    this.stageEl.innerHTML = compiled.slidesHtml.map((html, i) => `<div class="ibd-slide-shell${i === this.currentSlide ? " is-current" : ""}">${html}</div>`).join(`
`);
    this.updateScale();
    if (compiled.charts.length > 0) {
      const Plotly = await ensurePlotly(this.app);
      if (Plotly) {
        for (const ch of compiled.charts) {
          const plotEl = this.stageEl.querySelector(`#${ch.domId}`);
          if (plotEl) {
            try {
              await Plotly.newPlot(plotEl, ch.spec.data, ch.spec.layout, ch.spec.config);
            } catch (err) {
              compiled.diagnostics.push({
                severity: "ERROR",
                code: "PLOTLY_RENDER_ERR",
                location: `${ch.slideLabel} S${ch.slotIndex}`,
                message: String(err?.message || err),
                fix: "Check chart numeric arrays and YAML schema."
              });
            }
          }
        }
      }
    }
    this.probeDomOverflow(compiled.diagnostics);
    this.updateDiagnosticsUI(compiled.diagnostics);
  }
  probeDomOverflow(diags) {
    const slides = Array.from(this.stageEl.querySelectorAll("section.ibd-slide"));
    for (const sec of slides) {
      if (sec.classList.contains("is-chromeless"))
        continue;
      const label = sec.getAttribute("data-slide") || "Slide";
      if (sec.scrollHeight > 724) {
        diags.push({
          severity: "WARN",
          code: "SLIDE_OVERFLOW_Y",
          location: label,
          message: `Slide content height is ${sec.scrollHeight}px (+${sec.scrollHeight - 720}px over 720px canvas).`,
          fix: "Shorten rows/text or pass a smaller `height:` on the chart block."
        });
      }
    }
  }
  updateDiagnosticsUI(diags) {
    const errs = diags.filter((d) => d.severity === "ERROR");
    const warns = diags.filter((d) => d.severity === "WARN");
    this.badgeEl.className = "ibd-status-badge";
    if (errs.length > 0) {
      this.badgeEl.classList.add("is-err");
      this.badgeEl.textContent = `✕ ${errs.length} 错误` + (warns.length ? ` · ${warns.length} 提示` : "");
    } else if (warns.length > 0) {
      this.badgeEl.classList.add("is-warn");
      this.badgeEl.textContent = `⚠ ${warns.length} 排版提示`;
    } else {
      this.badgeEl.classList.add("is-ok");
      this.badgeEl.textContent = "✓ 0 Issues";
      this.drawerOpen = false;
      this.drawerEl.classList.remove("is-open");
    }
    if (diags.length === 0) {
      this.drawerEl.empty();
      return;
    }
    this.drawerEl.innerHTML = diags.map((d) => `<div style="margin-bottom:4px;"><b>[${d.severity}] ${d.location} (${d.code})</b>: ${d.message} <span style="opacity:0.8;">→ ${d.fix}</span></div>`).join("");
  }
  async exportHtmlFile() {
    if (!this.file)
      return;
    const ast = parseDeck(this.rawText);
    const compiled = compileDeck(ast, this.themeOverride || undefined);
    const css = await this.plugin.readPluginCss();
    const html = buildStandaloneHtml(this.file.basename, compiled, css);
    const exportFolder = "export";
    if (!await this.app.vault.adapter.exists(exportFolder)) {
      await this.app.vault.adapter.mkdir(exportFolder);
    }
    const outRel = `${exportFolder}/${this.file.basename}.html`;
    await this.app.vault.adapter.write(outRel, html);
    new import_obsidian.Notice(`已导出交互式单文件 HTML：${outRel}`);
  }
  async printPdf() {
    if (!this.file)
      return;
    const ast = parseDeck(this.rawText);
    const compiled = compileDeck(ast, this.themeOverride || undefined);
    const css = await this.plugin.readPluginCss();
    const html = buildStandaloneHtml(this.file.basename, compiled, css);
    const win = window.open("", "_blank", "width=1280,height=760");
    if (!win) {
      new import_obsidian.Notice("无法打开打印窗口，请先导出 HTML 后在浏览器打印 PDF。");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
    }, 900);
  }
}

// src/main.ts
var CUSTOM_THEMES_DIR = "05 Obsidian/slides/themes";

class IBDeckPlugin extends import_obsidian2.Plugin {
  markdownOverrideLeaves = new WeakMap;
  decoratedMarkdownViews = new WeakSet;
  api = {
    ThemeRegistry,
    LayoutRegistry,
    BlockRegistry,
    ChartRegistry,
    parseDeck,
    compileDeck,
    validateDeck,
    exportCatalogMarkdown
  };
  async onload() {
    ensureBuiltinsRegistered();
    await this.loadCustomVaultThemes();
    this.registerView(VIEW_TYPE_IB_DECK, (leaf) => new IBDeckView(leaf, this));
    this.addCommand({
      id: "toggle-ib-deck-view",
      name: "Toggle IB Deck Slide View / Markdown Editor",
      callback: () => {
        const leaf = this.app.workspace.activeLeaf;
        if (!leaf)
          return;
        if (leaf.view.getViewType() === VIEW_TYPE_IB_DECK) {
          this.switchLeafToMarkdown(leaf);
        } else if (leaf.view instanceof import_obsidian2.MarkdownView && leaf.view.file) {
          this.switchLeafToDeck(leaf, leaf.view.file);
        }
      }
    });
    this.registerEvent(this.app.workspace.on("file-open", (file) => {
      if (!file || file.extension !== "md")
        return;
      const leaf = this.app.workspace.activeLeaf;
      if (!leaf)
        return;
      this.maybeAutoSwitchLeaf(leaf, file);
    }));
    this.registerEvent(this.app.workspace.on("layout-change", () => {
      for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
        const mv = leaf.view;
        if (mv?.file) {
          this.ensureMarkdownToggleAction(mv);
          this.maybeAutoSwitchLeaf(leaf, mv.file);
        }
      }
    }));
    window.IBDeck = this.api;
  }
  onunload() {
    delete window.IBDeck;
  }
  isDeckFile(file) {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    return Boolean(fm && (fm.deck === true || fm.slides === "ib-deck"));
  }
  maybeAutoSwitchLeaf(leaf, file) {
    if (leaf.view.getViewType() === VIEW_TYPE_IB_DECK)
      return;
    if (!this.isDeckFile(file))
      return;
    if (this.markdownOverrideLeaves.get(leaf) === file.path)
      return;
    this.switchLeafToDeck(leaf, file);
  }
  ensureMarkdownToggleAction(mv) {
    if (this.decoratedMarkdownViews.has(mv))
      return;
    this.decoratedMarkdownViews.add(mv);
    mv.addAction("presentation", "切换为 IB Deck 画册视图", () => {
      if (mv.file) {
        this.markdownOverrideLeaves.delete(mv.leaf);
        this.switchLeafToDeck(mv.leaf, mv.file);
      }
    });
  }
  async switchLeafToDeck(leaf, file) {
    this.markdownOverrideLeaves.delete(leaf);
    await leaf.setViewState({
      type: VIEW_TYPE_IB_DECK,
      state: { file: file.path },
      active: true
    });
  }
  async switchLeafToMarkdown(leaf) {
    const view = leaf.view;
    const filePath = view?.file?.path;
    if (!filePath)
      return;
    this.markdownOverrideLeaves.set(leaf, filePath);
    await leaf.setViewState({
      type: "markdown",
      state: { file: filePath },
      active: true
    });
  }
  async readPluginCss() {
    const cssPath = `${this.manifest.dir}/styles.css`;
    if (await this.app.vault.adapter.exists(cssPath)) {
      return await this.app.vault.adapter.read(cssPath);
    }
    return "";
  }
  async loadCustomVaultThemes() {
    try {
      if (!await this.app.vault.adapter.exists(CUSTOM_THEMES_DIR))
        return;
      const listed = await this.app.vault.adapter.list(CUSTOM_THEMES_DIR);
      for (const f of listed.files) {
        if (!f.endsWith(".json"))
          continue;
        const raw = await this.app.vault.adapter.read(f);
        const parsed = JSON.parse(raw);
        if (parsed?.id) {
          ThemeRegistry.register({
            ...GS_LIGHT_THEME,
            ...parsed,
            tokens: { ...GS_LIGHT_THEME.tokens, ...parsed.tokens || {} },
            chartPalette: { ...GS_LIGHT_THEME.chartPalette, ...parsed.chartPalette || {} }
          });
        }
      }
    } catch (e) {
      console.warn("[ib-deck] Failed loading custom themes:", e);
    }
  }
}
