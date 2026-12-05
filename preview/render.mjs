// Renders the JVLI home page locally: the real section/snippet Liquid files,
// templates/index.json and sections/header-group.json, with sample Shopify
// data. Output: out/index.html (+ assets). Screenshot with screenshot.mjs.
//
// Environment:
//   SENSE_BASE_CSS  path to Sense's base.css (default: the theme's own assets/base.css)
//   STANDINS_DIR    folder of stand-in photos named <section>.<setting>.jpg,
//                   <section>.<block>.jpg or product-<n>.jpg (optional)
//   TEMPLATE        template to render, e.g. page.favorites (default: index)
//   LOGGED_IN       set to render as a signed-in customer
//   MTO             render a made-to-order product (Size chosen on
//                   the page, with a pant and a dupatta add-on); with
//                   TEMPLATE=cart, the first line carries them and is paired
//                   with a pant line and a dupatta line (a full set)
//   DUPATTA_SOLD_OUT with MTO, the dupatta add-on is sold out
//   PANT_SOLD_OUT    with MTO, the pant add-on is sold out
//   THREAD           force the kolam thread on (or NO_THREAD off); otherwise
//                   it follows the live theme setting, like NO_WRITE/WRITE
//                   for the handwriting
//   STORE            "sample" to use the made-up products and menu instead of
//                   store-snapshot.json (the live store's menus, collections,
//                   New In products and photos)
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Liquid } from "liquidjs";

const here = dirname(fileURLToPath(import.meta.url));
const theme = join(here, "..");
const out = join(here, "out");
const standins = process.env.STANDINS_DIR;
mkdirSync(join(out, "assets"), { recursive: true });
mkdirSync(join(out, "images"), { recursive: true });

const readJson = (file) =>
  JSON.parse(readFileSync(join(theme, file), "utf8").replace(/^\/\*[\s\S]*?\*\/\s*/, ""));

/* ---------- Images ---------- */

function imageFromFile(file, alt = "") {
  const name = basename(file);
  cpSync(file, join(out, "images", name));
  // Dimensions are only used for width/height attributes; a rough value is fine.
  return { src: `images/${name}`, width: 1600, height: 1200, aspect_ratio: 1600 / 1200, alt };
}

function standin(key) {
  if (!standins) return null;
  for (const ext of ["jpg", "png"]) {
    const file = join(standins, `${key}.${ext}`);
    if (existsSync(file)) return imageFromFile(file);
  }
  return null;
}

/* ---------- Theme settings ---------- */

// Theme settings as the live theme has them: config/settings_data.json's
// current values over settings_schema.json's defaults.
const themeSettings = (() => {
  const schema = JSON.parse(readFileSync(join(theme, "config", "settings_schema.json"), "utf8"));
  const values = {};
  for (const group of schema) for (const def of group.settings ?? []) if (def.id && "default" in def) values[def.id] = def.default;
  const current = readJson("config/settings_data.json").current;
  return { ...values, ...(typeof current === "object" ? current : {}) };
})();
const flag = (on, off, setting) => (process.env[on] ? true : process.env[off] ? false : !!themeSettings[setting]);
const showThread = flag("THREAD", "NO_THREAD", "jvli_thread_enabled");
const showWrite = flag("WRITE", "NO_WRITE", "jvli_handwriting_enabled");

/* ---------- Live store snapshot ---------- */

const snapshotFile = join(here, "store-snapshot.json");
const snapshot = process.env.STORE !== "sample" && existsSync(snapshotFile) ? JSON.parse(readFileSync(snapshotFile, "utf8")) : null;
const imageCache = join(here, "out", "image-cache");
mkdirSync(imageCache, { recursive: true });

// A Shopify CDN photo, downloaded once (at most 1200 px wide) and served
// from out/images. Null when the CDN can't be reached.
function remoteImage(url, { width = 1200, height = 1440, alt = "" } = {}) {
  const sized = url + (url.includes("?") ? "&" : "?") + "width=1200";
  const name = createHash("sha1").update(sized).digest("hex").slice(0, 16) + (url.match(/\.(jpe?g|png|webp)/i)?.[0] ?? ".jpg");
  const cached = join(imageCache, name);
  if (!existsSync(cached)) {
    try {
      execFileSync("curl", ["-sSf", "--retry", "2", "-o", cached, sized], { stdio: "ignore" });
    } catch {
      return null;
    }
  }
  cpSync(cached, join(out, "images", name));
  return { src: `images/${name}`, width, height, aspect_ratio: width / height, alt };
}

// shopify://shop_images/<file> (an image picked in the theme editor).
function shopImage(value) {
  const name = typeof value === "string" && value.startsWith("shopify://shop_images/") ? value.slice(22) : null;
  return snapshot && name ? remoteImage(snapshot.files_base + encodeURIComponent(name)) : null;
}

/* ---------- Sample store data ---------- */

const sizes = process.env.SIX_SIZES ? ["XXS", "XS", "S", "M", "L", "XL"] : ["XS", "S", "M", "L", "XL"];
const sampleProducts = [
  ["Mei Short Kurti", 79900],
  ["Thendral Kurti", 89900],
  ["Nilaa Kurti", 89900],
  ["Kaveri Kurti", 89900],
  ["Malar Short Kurti", 79900],
].map(([title, price], i) => {
  const image = standin(`product-${i + 1}`);
  const variants = sizes.map((size, j) => ({
    id: 4000 + i * 10 + j,
    options: [size],
    available: !(i === 3 && size === "XS"),
  }));
  const handle = title.toLowerCase().replace(/ /g, "-");
  return {
    id: 9000 + i,
    title,
    handle,
    url: `/products/${handle}`,
    price,
    compare_at_price: null,
    available: true,
    featured_media: { preview_image: image },
    media: [{ preview_image: image }],
    options_with_values: [{ name: "Size", values: sizes }],
    variants,
    selected_or_first_available_variant: variants[0],
  };
});

const collections = {
  "new-in": {
    title: "New In",
    url: "/collections/new-in",
    products: sampleProducts,
    products_count: sampleProducts.length,
    featured_image: null,
  },
};

const menus = {
  "main-menu": {
    links: [
      { title: "Shop", url: "/collections/all" },
      { title: "New In", url: "/collections/new-in" },
      { title: "Kurtis", url: "/collections/kurtis" },
      { title: "Collections", url: "/collections" },
      { title: "Our Story", url: "/pages/our-story" },
    ],
  },
};

// With the snapshot: the live New In products, collections and menus.
const liveProducts = (snapshot?.new_in ?? []).map((p, i) => {
  const images = p.images.map((img) => remoteImage(img.url, img)).filter(Boolean);
  const fallback = standin(`product-${(i % 5) + 1}`);
  const media = (images.length ? images : [fallback]).map((image) => ({ preview_image: image }));
  const variants = p.variants.map((v) => ({ id: v.id, options: ["Default Title"], available: v.available }));
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    url: `/products/${p.handle}`,
    tags: p.tags ?? [],
    price: p.price,
    compare_at_price: p.compare_at_price,
    available: variants.some((v) => v.available),
    featured_media: media[0],
    media,
    options_with_values: [{ name: "Title", values: ["Default Title"] }],
    variants,
    selected_or_first_available_variant: variants.find((v) => v.available) ?? variants[0],
    metafields: { custom: { made_to_order_sizes: { value: p.made_to_order_sizes } } },
  };
});

if (snapshot) {
  for (const c of snapshot.collections) {
    collections[c.handle] = {
      title: c.title,
      handle: c.handle,
      url: `/collections/${c.handle}`,
      products: c.handle === "new-in" ? liveProducts : [],
      products_count: c.count,
      all_products_count: c.count,
      published: c.published,
      featured_image: null,
    };
  }
  for (const [handle, links] of Object.entries(snapshot.menus)) {
    menus[handle] = { links: links.map(([title, url, kids]) => ({ title, url, links: (kids ?? []).map(([t, u]) => ({ title: t, url: u })) })) };
  }
}

// The product page's product: the first sample, with a gallery, options and
// one sold-out size, as Shopify's product object exposes them.
function sampleProductPage() {
  const base = sampleProducts[3];
  // The third photo is a fabric close-up: only it gets the magnifier.
  const media = [1, 2, 3].map((n, i) => ({ id: 700 + i, media_type: "image", alt: i === 2 ? "Fabric close-up of the block print" : "", preview_image: standin(`product-${((3 + i) % 5) + 1}`) }));
  const variants = base.variants.map((v, i) => ({
    ...v,
    title: v.options[0],
    price: base.price,
    compare_at_price: i === 0 ? null : 119900,
    featured_media: null,
  }));
  const current = variants.find((v) => v.available);
  return {
    ...base,
    description: "<p>A relaxed straight kurti in soft cotton, hand block printed in madder red. Three-quarter sleeves, side slits and a keyhole neckline.</p>",
    media,
    featured_media: media[0],
    has_only_default_variant: false,
    options_with_values: [{ name: "Size", values: sizes, selected_value: current.options[0] }],
    variants,
    selected_or_first_available_variant: current,
    metafields: { custom: {} },
  };
}

// MTO=1: a made-to-order product: one variant, Size chosen as a
// line item property from the product's own field.
function sampleMadeToOrder(page) {
  const only = { ...page.variants[1], title: "Default Title", options: ["Default Title"], available: true, inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 3 };
  return {
    ...page,
    has_only_default_variant: true,
    options_with_values: [{ name: "Title", values: ["Default Title"], selected_value: "Default Title" }],
    variants: [only],
    selected_or_first_available_variant: only,
    metafields: {
      custom: {
        made_to_order_sizes: { value: ["XS", "S", "M", "L", "XL"] },
        // Its own pant: ₹600, 4 in stock (more than the kurti's 3).
        made_to_order_pant: {
          value: {
            id: 902,
            title: `Pant for ${page.title}`,
            selected_or_first_available_variant: process.env.PANT_SOLD_OUT
              ? { id: 9020, price: 60000, available: false, inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 0 }
              : { id: 9020, price: 60000, available: true, inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 4 },
          },
        },
        // Its own dupatta: ₹300, 2 in stock (fewer than the kurti's 3).
        made_to_order_dupatta: {
          value: {
            id: 901,
            title: `Dupatta for ${page.title}`,
            selected_or_first_available_variant: process.env.DUPATTA_SOLD_OUT
              ? { id: 9010, price: 30000, available: false, inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 0 }
              : { id: 9010, price: 30000, available: true, inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 2 },
          },
        },
      },
    },
  };
}

// /collections/all with filters (one active) and sort options.
function sampleCollectionPage() {
  const value = (label, count, active = false) => ({
    label, value: label, count, active, param_name: "filter.v.option.size",
    url_to_remove: "/collections/all",
  });
  const size = sizes.map((label) => value(label, label === "XS" ? 0 : 5, label === "M"));
  return {
    title: "All products",
    url: "/collections/all",
    description: "",
    products: sampleProducts,
    products_count: sampleProducts.length,
    sort_by: "",
    default_sort_by: "manual",
    sort_options: [
      { name: "Featured", value: "manual" },
      { name: "Best selling", value: "best-selling" },
      { name: "Price, low to high", value: "price-ascending" },
      { name: "Price, high to low", value: "price-descending" },
      { name: "Date, new to old", value: "created-descending" },
    ],
    filters: [
      {
        label: "Availability", type: "list", url_to_remove: "/collections/all",
        values: [{ ...value("In stock", 5), param_name: "filter.v.availability" }, { ...value("Out of stock", 1), param_name: "filter.v.availability" }],
        active_values: [],
      },
      {
        label: "Price", type: "price_range", url_to_remove: "/collections/all", range_max: 89900,
        min_value: { param_name: "filter.v.price.gte", value: null },
        max_value: { param_name: "filter.v.price.lte", value: null },
        active_values: [],
      },
      { label: "Size", type: "list", url_to_remove: "/collections/all", values: size, active_values: size.filter((v) => v.active) },
    ],
  };
}

/* ---------- Setting values -> Liquid objects ---------- */

function schemaOf(type) {
  const source = readFileSync(join(theme, "sections", `${type}.liquid`), "utf8");
  const match = source.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/);
  return JSON.parse(match[1]);
}

function resolveSettings(defs, values, standinKey) {
  const settings = {};
  for (const def of defs.filter((d) => d.id)) {
    let value = values[def.id] ?? def.default ?? null;
    if (def.type === "image_picker") {
      value = shopImage(value) ?? standin(`${standinKey}.${def.id}`);
    } else if (def.type === "collection") {
      value = value ? collections[value] ?? { title: value, url: `/collections/${value}`, products: [], products_count: 0 } : null;
    } else if (def.type === "link_list") {
      value = menus[value] ?? { links: [] };
    } else if (def.type === "page") {
      // Preview a size chart page so the pop-up can be checked.
      value = def.id === "size_chart_page"
        ? { title: "Size guide", content: '<p class="jvli-size-guide__sub">அளவு வழிகாட்டி</p><table><thead><tr><th>Size</th><th>Chest</th><th>Waist</th><th>Hip</th></tr></thead><tbody><tr><td>XXS</td><td>32</td><td>28</td><td>35</td></tr><tr><td>XS</td><td>34</td><td>30</td><td>37</td></tr><tr><td>S</td><td>36</td><td>32</td><td>39</td></tr><tr><td>M</td><td>38</td><td>34</td><td>41</td></tr><tr><td>L</td><td>40</td><td>36</td><td>43</td></tr></tbody></table><p><em>All measurements are in inches.</em></p><h3>Fit notes</h3><p>If you prefer a relaxed fit, choose one size up.</p>' }
        : null;
    } else if (def.type === "url" && typeof value === "string") {
      value = value.replace(/^shopify:\/\/(collections|pages|products)\//, "/$1/");
    }
    settings[def.id] = value;
  }
  return settings;
}

function buildSection(id, config) {
  const schema = schemaOf(config.type);
  const blockDefs = Object.fromEntries((schema.blocks ?? []).map((b) => [b.type, b]));
  const blocks = (config.block_order ?? []).map((blockId) => {
    const block = config.blocks[blockId];
    return {
      id: blockId,
      type: block.type,
      shopify_attributes: "",
      settings: resolveSettings(blockDefs[block.type]?.settings ?? [], block.settings ?? {}, `${id}.${blockId}`),
    };
  });
  return {
    type: config.type,
    wrapperClass: schema.class ?? "",
    section: { id, settings: resolveSettings(schema.settings ?? [], config.settings ?? {}, id), blocks },
  };
}

/* ---------- Liquid engine with the Shopify bits these files use ---------- */

const engine = new Liquid({
  root: [join(theme, "sections"), join(theme, "snippets")],
  partials: join(theme, "snippets"),
  extname: ".liquid",
  strictFilters: true,
});

engine.registerTag("schema", {
  parse(_token, remainTokens) {
    let token;
    while ((token = remainTokens.shift())) {
      if (token.name === "endschema") return;
    }
  },
  render() {
    return "";
  },
});

// {% form 'product', product, class: 'x', data-foo: '' %} ... {% endform %}
engine.registerTag("form", {
  parse(token, remainTokens) {
    this.attrs = [...token.args.matchAll(/([\w-]+):\s*'([^']*)'/g)]
      .map(([, name, value]) => (value === "" ? name : `${name}="${value}"`))
      .join(" ");
    this.templates = [];
    const stream = this.liquid.parser
      .parseStream(remainTokens)
      .on("tag:endform", () => stream.stop())
      .on("template", (tpl) => this.templates.push(tpl))
      .on("end", () => {
        throw new Error("form tag not closed");
      });
    stream.start();
  },
  *render(ctx, emitter) {
    emitter.write(`<form method="post" action="/cart/add" ${this.attrs}>`);
    yield this.liquid.renderer.renderTemplates(this.templates, ctx, emitter);
    emitter.write("</form>");
  },
});
engine.registerFilter("payment_button", () =>
  '<div class="shopify-payment-button"><button type="button" class="shopify-payment-button__button shopify-payment-button__button--unbranded">Buy it now</button><button type="button" class="shopify-payment-button__more-options">More payment options</button></div>',
);
engine.registerFilter("metafield_tag", (value) => value);
engine.registerFilter("money_without_currency", (cents) => String(Number(cents) / 100));
// Shopify's rupee format: "₹1,234.00".
const rupees = (cents) => "₹" + (Number(cents) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
engine.registerFilter("money", rupees);
engine.registerFilter("money_with_currency", (cents) => rupees(cents) + " INR");

// {% paginate collection.products by N %}: exposes a two-page `paginate`.
engine.registerTag("paginate", {
  parse(token, remainTokens) {
    this.templates = [];
    const stream = this.liquid.parser
      .parseStream(remainTokens)
      .on("tag:endpaginate", () => stream.stop())
      .on("template", (tpl) => this.templates.push(tpl))
      .on("end", () => {
        throw new Error("paginate tag not closed");
      });
    stream.start();
  },
  *render(ctx, emitter) {
    ctx.push({
      paginate: {
        pages: 2,
        current_page: 1,
        previous: null,
        next: { url: "?page=2" },
        parts: [
          { title: 1, is_link: false },
          { title: 2, is_link: true, url: "?page=2" },
        ],
      },
    });
    yield this.liquid.renderer.renderTemplates(this.templates, ctx, emitter);
    ctx.pop();
  },
});

engine.registerFilter("asset_url", (name) => `assets/${name}`);
engine.registerFilter("stylesheet_tag", (url) => `<link rel="stylesheet" href="${url}">`);
engine.registerFilter("image_url", (image) => (image && image.src) || "");
engine.registerFilter("placeholder_svg_tag", (_name, cls = "") =>
  `<svg class="${cls}" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><rect width="400" height="300" fill="#d9cfc3"/><path d="M0 300 140 150l80 80 60-50 120 120Z" fill="#cbbfb1"/></svg>`,
);
engine.registerFilter("money_without_trailing_zeros", (cents) => {
  const value = Number(cents) / 100;
  return `₹${Number.isInteger(value) ? value : value.toFixed(2)}`;
});
// Shopify divides as floats when either side is a float (e.g. `divided_by: 100.0`).
engine.registerFilter("divided_by", (a, b) => Number(a) / Number(b));

function sampleCart() {
  const line = (p, size, qty, discount = 0) => ({
    key: `${p.id}:${size}`,
    url: `${p.url}?variant=1`,
    image: p.featured_media && p.featured_media.preview_image,
    title: `${p.title} - ${size}`,
    product: { title: p.title, has_only_default_variant: false },
    options_with_values: [{ name: "Size", value: size }],
    properties: {},
    line_level_discount_allocations: discount ? [{ amount: discount, discount_application: { title: "WELCOME10" } }] : [],
    quantity: qty,
    final_price: (p.price * qty - discount) / qty,
    original_line_price: p.price * qty,
    final_line_price: p.price * qty - discount,
    url_to_remove: "/cart/change?line=1&quantity=0",
    variant: { inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 5 },
  });
  const items = [line(sampleProducts[0], "M", 1), line(sampleProducts[1], "S", 2, 17980), line(sampleProducts[3], "L", 1)];
  // MTO=1: the first line is made to order, its choices saved as properties.
  if (process.env.MTO) {
    const kurti = items[0];
    kurti.properties = { Size: "M", _hidden: "x" };
    kurti.product_id = 900;
    kurti.options_with_values = [];
    kurti.product = { ...kurti.product, has_only_default_variant: true, metafields: { custom: { made_to_order_pant: { value: { id: 902 } }, made_to_order_dupatta: { value: { id: 901 } } } } };
    // ...bought as a full set, its dupatta and pant listed last so the bag
    // has to pair them.
    const dupatta = line({ ...sampleProducts[2], price: 30000, title: `Dupatta for ${kurti.product.title}` }, "", 1);
    items.push({
      ...dupatta,
      key: "901:dupatta",
      product_id: 901,
      product: { title: `Dupatta for ${kurti.product.title}`, has_only_default_variant: true },
      options_with_values: [],
      properties: { For: `${kurti.product.title} (M)` },
      variant: { inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 3 },
    });
    const pant = line({ ...sampleProducts[2], price: 60000, title: `Pant for ${kurti.product.title}` }, "", 1);
    items.push({
      ...pant,
      key: "902:pant",
      product_id: 902,
      product: { title: `Pant for ${kurti.product.title}`, has_only_default_variant: true },
      options_with_values: [],
      properties: { Size: "M", For: `${kurti.product.title} (M)` },
      variant: { inventory_management: "shopify", inventory_policy: "deny", inventory_quantity: 2 },
    });
  }
  const subtotal = items.reduce((sum, item) => sum + item.final_line_price, 0);
  return {
    items,
    item_count: items.reduce((n, item) => n + item.quantity, 0),
    // CART_SUBTOTAL=2500 overrides the subtotal (in rupees) to preview the rewards bar.
    items_subtotal_price: process.env.CART_SUBTOTAL ? Number(process.env.CART_SUBTOTAL) * 100 : subtotal,
    total_price: subtotal,
    taxes_included: true,
    cart_level_discount_applications: [],
    note: "",
  };
}

function sampleSearch(terms) {
  if (terms === "none") return { performed: false, terms: "", results: [], results_count: 0 };
  if (terms === "empty") return { performed: true, terms: "silk", results: [], results_count: 0 };
  const results = [
    ...sampleProducts.map((p) => ({ ...p, object_type: "product" })),
    { object_type: "page", title: "Our Fabrics", url: "/pages/our-fabrics" },
    { object_type: "article", title: "How we choose our cotton", url: "/blogs/journal/cotton" },
  ];
  // MTO=1: a dupatta and a pant add-on match too; the page must leave them out.
  if (process.env.MTO) {
    results.unshift({ ...sampleProducts[2], id: 901, title: "Dupatta for Kaveri Kurti", tags: ["dupatta"], object_type: "product" });
    results.unshift({ ...sampleProducts[2], id: 902, title: "Pant for Kaveri Kurti", tags: ["pant"], object_type: "product" });
  }
  return { performed: true, terms, results, results_count: results.length };
}

const globals = {
  routes: {
    root_url: "/",
    search_url: "/search",
    account_url: "/account",
    account_login_url: "/account/login",
    product_recommendations_url: "/recommendations/products",
    cart_url: "/cart",
    cart_add_url: "/cart/add",
    all_products_collection_url: "/collections/all",
    collections_url: "/collections",
  },
  shop: { name: "JVLI", customer_accounts_enabled: true, refund_policy: { url: "/policies/refund-policy" } },
  customer: process.env.LOGGED_IN ? { id: 1, first_name: "Test" } : null,
  // /cart: CART=empty for an empty bag; otherwise three sample lines.
  cart: process.env.TEMPLATE === "cart" && process.env.CART !== "empty" ? sampleCart() : { item_count: 0, items: [] },
  settings: themeSettings,
  request: { page_type: (process.env.TEMPLATE || "index").split(".")[0] },
  product: process.env.MTO ? sampleMadeToOrder(sampleProductPage()) : sampleProductPage(),
  collection: sampleCollectionPage(),
  // /search: SEARCH_TERMS=<words> (default "cotton"), "empty" for no
  // results, or "none" for the page before searching.
  search: sampleSearch(process.env.SEARCH_TERMS || "cotton"),
  linklists: menus,
  // /collections: the live published collections with the snapshot, else
  // a few samples, including a tax one that should be hidden.
  collections: snapshot
    ? Object.values(collections).filter((c) => c.published)
    : [
      { title: "New In", handle: "new-in", url: "/collections/new-in", all_products_count: 5, featured_image: standin("jvli_categories.cat_new.image"), products: sampleProducts, published_at: "2026-09-01" },
      { title: "Sarees", handle: "sarees", url: "/collections/sarees", all_products_count: 1, featured_image: null, products: [sampleProducts[2]], published_at: "2026-08-01" },
      { title: "gst-5", handle: "gst-5", url: "/collections/gst-5", all_products_count: 9, featured_image: null, products: [], published_at: "2026-01-01" },
      { title: "Short Kurtis", handle: "short-kurtis", url: "/collections/short-kurtis", all_products_count: 3, featured_image: standin("jvli_categories.cat_short.image"), products: sampleProducts, published_at: "2026-07-01" },
      ],
  recommendations: { performed: false },
};

async function renderSection(id, config, groupClass = "") {
  if (config.disabled) return "";
  const { type, wrapperClass, section } = buildSection(id, config);
  // Shopify's global objects are visible inside rendered snippets too.
  const html = await engine.renderFile(type, { section }, { globals });
  return `<div id="shopify-section-${id}" class="shopify-section ${groupClass} ${wrapperClass}">${html}</div>`;
}

/* ---------- Page ---------- */

const headerGroup = readJson("sections/header-group.json");
const index = readJson(`templates/${process.env.TEMPLATE || "index"}.json`);

let header = "";
for (const id of headerGroup.order) {
  header += await renderSection(id, headerGroup.sections[id], "shopify-section-group-header-group");
}
let main = "";
for (const id of index.order) {
  main += await renderSection(id, index.sections[id]);
}

// Product card views, as /products/<handle>?view=favorites-internal-do-not-use returns them.
mkdirSync(join(out, "products"), { recursive: true });
for (const product of sampleProducts) {
  writeFileSync(join(out, "products", product.handle), await engine.renderFile("jvli-product-card", { ...globals, product }));
}

for (const file of readdirSync(join(theme, "assets"))) {
  cpSync(join(theme, "assets", file), join(out, "assets", file));
}
let senseCss = "";
const senseBase = process.env.SENSE_BASE_CSS ?? join(theme, "assets", "base.css");
if (senseBase && existsSync(senseBase)) {
  cpSync(senseBase, join(out, "assets", "base.css"));
  senseCss = '<link rel="stylesheet" href="assets/base.css">';
}

writeFileSync(
  join(out, "index.html"),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JVLI home preview</title>
<style>
  /* The CSS variables Sense's layout normally prints from theme settings. */
  :root {
    --font-body-family: Assistant, sans-serif; --font-body-style: normal; --font-body-weight: 400;
    --font-heading-family: Assistant, sans-serif; --font-heading-style: normal; --font-heading-weight: 400;
    --font-body-scale: 1; --font-heading-scale: 1;
    --color-foreground: 18, 18, 18; --color-background: 255, 255, 255; --color-link: 18, 18, 18;
    --page-width: 120rem; --buttons-border-width: 1px;
  }
  html { font-size: 62.5%; }
  body { margin: 0; font-size: 1.5rem; letter-spacing: 0.06rem; line-height: 1.8; font-family: var(--font-body-family); color: rgb(var(--color-foreground)); background: rgb(var(--color-background)); }
</style>
${senseCss}
</head>
<body class="gradient"${showWrite ? " data-jvli-write" : ""}>
${header}
<main id="MainContent" class="content-for-layout" role="main"${showThread ? " data-jvli-thread" : ""}>
${main}
</main>
<div class="shopify-section shopify-section-group-footer-group"><footer class="footer" style="padding-top:60px;padding-bottom:300px;min-height:60vh;padding-inline:20px;background:#50121f;color:#faf6ee;font:14px sans-serif">Sense footer (colour scheme 2)</footer></div>
</body>
</html>
`,
);
console.log(`Rendered ${join(out, "index.html")}`);
