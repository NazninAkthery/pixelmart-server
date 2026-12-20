import type { CoverKind } from "./covers.js";

export const categories: { name: string; slug: CoverKind; description: string; icon: string }[] = [
  { name: "UI Kits", slug: "ui-kits", description: "Component libraries and design systems for apps and dashboards.", icon: "layout-grid" },
  { name: "Website Templates", slug: "website-templates", description: "Ready-to-launch landing pages, portfolios and SaaS sites.", icon: "panels-top-left" },
  { name: "Source Code", slug: "source-code", description: "Starter kits, boilerplates and full app source code.", icon: "code-xml" },
  { name: "Icons & Illustrations", slug: "icons-illustrations", description: "Icon sets, spot illustrations and vector packs.", icon: "shapes" },
  { name: "E-books", slug: "e-books", description: "Guides and playbooks for designers, developers and makers.", icon: "book-open" },
  { name: "Presentations", slug: "presentations", description: "Pitch decks and slide templates for Keynote, PowerPoint and Slides.", icon: "presentation" },
  { name: "Fonts", slug: "fonts", description: "Display and text typefaces with web licences.", icon: "type" },
  { name: "3D Assets", slug: "3d-assets", description: "Models, scenes and render-ready 3D packs.", icon: "box" },
];

export interface SeedPerson {
  name: string;
  email: string;
  image: string;
  bio: string;
  phone: string;
  joinedMonthsAgo: number;
}

export interface SeedSeller extends SeedPerson {
  storeName: string;
  storeDescription: string;
  specialty: string;
  portfolioUrl: string;
  country: string;
}

const avatar = (id: number) => `https://i.pravatar.cc/300?img=${id}`;

export const sellers: SeedSeller[] = [
  {
    name: "Tahmid Rahman",
    email: "seller@pixelmart.dev",
    image: avatar(12),
    bio: "Product designer building calm, accessible interfaces for SaaS teams.",
    phone: "+880 1711 204 118",
    joinedMonthsAgo: 11,
    storeName: "Northwind Studio",
    storeDescription: "Design systems and dashboard UI kits used by over a thousand product teams. Every kit ships with auto-layout, variables and dark mode.",
    specialty: "UI Kits",
    portfolioUrl: "https://dribbble.com/northwindstudio",
    country: "Bangladesh",
  },
  {
    name: "Maya Chen",
    email: "maya.chen@pixelmart.dev",
    image: avatar(45),
    bio: "Front-end engineer. I ship production-ready Next.js and React starters.",
    phone: "+1 415 555 0142",
    joinedMonthsAgo: 10,
    storeName: "Stackforge",
    storeDescription: "Typed, tested starter kits for Next.js, Express and React Native so you can skip the boilerplate and build the product.",
    specialty: "Source Code",
    portfolioUrl: "https://github.com/stackforge-dev",
    country: "United States",
  },
  {
    name: "Arif Hossain",
    email: "arif.hossain@pixelmart.dev",
    image: avatar(53),
    bio: "Illustrator and icon designer with a soft spot for line art.",
    phone: "+880 1819 330 274",
    joinedMonthsAgo: 9,
    storeName: "Lineplay",
    storeDescription: "Hand-crafted icon families and illustration packs on a consistent grid, exported for Figma, SVG and Lottie.",
    specialty: "Icons & Illustrations",
    portfolioUrl: "https://www.behance.net/lineplay",
    country: "Bangladesh",
  },
  {
    name: "Sofia Marques",
    email: "sofia.marques@pixelmart.dev",
    image: avatar(32),
    bio: "Brand strategist and type designer. Decks, fonts and storytelling.",
    phone: "+351 912 445 210",
    joinedMonthsAgo: 8,
    storeName: "Atelier Marques",
    storeDescription: "Presentation systems and display typefaces for founders and agencies who want their story to look as good as it sounds.",
    specialty: "Presentations & Fonts",
    portfolioUrl: "https://ateliermarques.design",
    country: "Portugal",
  },
  {
    name: "Kenji Watanabe",
    email: "kenji.watanabe@pixelmart.dev",
    image: avatar(59),
    bio: "3D generalist and author. I write about the craft of freelancing.",
    phone: "+81 90 5521 3380",
    joinedMonthsAgo: 7,
    storeName: "Polyroom",
    storeDescription: "Low-poly scenes, product mockup rigs and practical e-books about pricing and running a creative studio.",
    specialty: "3D Assets & E-books",
    portfolioUrl: "https://polyroom.art",
    country: "Japan",
  },
];

export const buyers: SeedPerson[] = [
  { name: "Nusrat Jahan", email: "buyer@pixelmart.dev", image: avatar(47), bio: "Freelance web designer in Dhaka.", phone: "+880 1552 118 904", joinedMonthsAgo: 9 },
  { name: "Daniel Okafor", email: "daniel.okafor@pixelmart.dev", image: avatar(14), bio: "Indie hacker shipping small SaaS tools.", phone: "+234 803 555 0199", joinedMonthsAgo: 8 },
  { name: "Emma Lindqvist", email: "emma.lindqvist@pixelmart.dev", image: avatar(44), bio: "Product designer at a fintech startup.", phone: "+46 70 555 21 87", joinedMonthsAgo: 8 },
  { name: "Rafiul Islam", email: "rafiul.islam@pixelmart.dev", image: avatar(60), bio: "CS student and part-time React developer.", phone: "+880 1923 774 015", joinedMonthsAgo: 7 },
  { name: "Priya Nair", email: "priya.nair@pixelmart.dev", image: avatar(26), bio: "Marketing lead who lives in slide decks.", phone: "+91 98450 55321", joinedMonthsAgo: 6 },
  { name: "Lucas Moreau", email: "lucas.moreau@pixelmart.dev", image: avatar(51), bio: "Agency founder, Paris.", phone: "+33 6 55 21 47 90", joinedMonthsAgo: 6 },
  { name: "Ayesha Siddiqua", email: "ayesha.siddiqua@pixelmart.dev", image: avatar(5), bio: "UX researcher and Figma enthusiast.", phone: "+880 1677 902 331", joinedMonthsAgo: 5 },
  { name: "Tom Becker", email: "tom.becker@pixelmart.dev", image: avatar(68), bio: "Game developer who needs a lot of 3D props.", phone: "+49 151 5550 8812", joinedMonthsAgo: 4 },
  { name: "Grace Kim", email: "grace.kim@pixelmart.dev", image: avatar(20), bio: "Startup founder preparing her seed round.", phone: "+82 10 5550 7713", joinedMonthsAgo: 3 },
  { name: "Omar Farouk", email: "omar.farouk@pixelmart.dev", image: avatar(57), bio: "Full-stack developer and open source contributor.", phone: "+20 100 555 6614", joinedMonthsAgo: 2 },
];

/** A buyer with a pending seller application, so the admin review queue has something in it. */
export const applicant = {
  person: buyers[3]!,
  application: {
    storeName: "Pixel Pantry",
    storeDescription: "Small, focused React component packs and Tailwind snippets for students and junior developers.",
    specialty: "Source Code",
    portfolioUrl: "https://github.com/rafiul-dev",
    phone: "+880 1923 774 015",
    country: "Bangladesh",
  },
};

export interface SeedProduct {
  name: string;
  category: CoverKind;
  seller: number;
  shortDescription: string;
  description: string;
  price: number;
  discountPrice?: number;
  tags: string[];
  software: string[];
  fileType: string;
  status?: "pending" | "rejected";
  rejectionReason?: string;
  popularity: number;
}

export const products: SeedProduct[] = [
  // UI kits — Northwind Studio
  {
    name: "Nimbus Dashboard UI Kit",
    category: "ui-kits",
    seller: 0,
    shortDescription: "320+ components and 60 screens for analytics and admin dashboards, light and dark.",
    description:
      "Nimbus is a complete dashboard design system built with Figma variables and auto-layout 5. It includes 320+ components (tables, charts, filters, date pickers, command menus), 60 ready-made screens for analytics, CRM and billing, and a token set that switches between light and dark mode in one click. Every component is documented with usage notes and accessibility guidance.",
    price: 49,
    discountPrice: 34,
    tags: ["dashboard", "admin", "figma", "design system", "dark mode"],
    software: ["Figma"],
    fileType: "FIG",
    popularity: 10,
  },
  {
    name: "Orbit Mobile Banking UI Kit",
    category: "ui-kits",
    seller: 0,
    shortDescription: "Fintech app kit with 90 iOS and Android screens, onboarding to card management.",
    description:
      "Orbit covers the full mobile banking journey: onboarding and KYC, account overview, transfers, cards, budgets, savings goals and settings. Screens are built for both iOS and Android with platform-appropriate navigation. Includes a chart library, 40 icons and a prototype flow you can present to stakeholders straight away.",
    price: 39,
    tags: ["mobile", "fintech", "banking", "ios", "android"],
    software: ["Figma"],
    fileType: "FIG",
    popularity: 8,
  },
  {
    name: "Formwise Form Components",
    category: "ui-kits",
    seller: 0,
    shortDescription: "Every form pattern you need: inputs, validation states, multi-step flows and pickers.",
    description:
      "Formwise is a focused kit for the hardest part of product design: forms. It includes text fields, selects, comboboxes, date and time pickers, file uploads, OTP inputs, and full multi-step checkout and onboarding flows. Each component ships with default, hover, focus, error, disabled and loading states so handoff is painless.",
    price: 24,
    discountPrice: 19,
    tags: ["forms", "inputs", "validation", "figma", "components"],
    software: ["Figma", "Sketch"],
    fileType: "FIG",
    popularity: 6,
  },
  {
    name: "Pulse Health App UI Kit",
    category: "ui-kits",
    seller: 0,
    shortDescription: "Wellness and telehealth app kit with appointment booking, trackers and chat.",
    description:
      "Pulse is a soft, friendly UI kit for health and wellness products. It includes appointment booking, doctor profiles, video consultation, medication reminders, activity and sleep trackers, and a care-team chat. Colour tokens are tested for WCAG AA contrast and the kit includes a large-text variant for accessibility reviews.",
    price: 35,
    tags: ["health", "telehealth", "mobile", "wellness", "accessibility"],
    software: ["Figma", "Adobe XD"],
    fileType: "XD",
    popularity: 4,
  },
  {
    name: "Commerce Admin Panel Kit",
    category: "ui-kits",
    seller: 0,
    shortDescription: "Back-office screens for online stores: orders, inventory, customers and reports.",
    description:
      "A practical admin panel kit for e-commerce teams. Includes order lists with bulk actions, order details, inventory with variants, customer profiles, discount builder, reports and settings. Designed on an 8-point grid with responsive breakpoints for desktop and tablet.",
    price: 42,
    tags: ["ecommerce", "admin", "inventory", "orders", "figma"],
    software: ["Figma"],
    fileType: "FIG",
    status: "pending",
    popularity: 0,
  },
  // Website templates — Northwind + Stackforge
  {
    name: "Lumen SaaS Landing Template",
    category: "website-templates",
    seller: 0,
    shortDescription: "Conversion-focused SaaS landing page with pricing, FAQ and 12 section variants.",
    description:
      "Lumen is a modern landing page template for SaaS products. It ships as a Figma file and a matching HTML + Tailwind build with 12 hero variants, feature grids, logo clouds, testimonials, pricing tables with monthly and yearly toggles, FAQ accordions and a blog layout. Lighthouse scores above 95 out of the box.",
    price: 29,
    discountPrice: 22,
    tags: ["saas", "landing page", "tailwind", "html", "pricing"],
    software: ["Figma", "Tailwind CSS"],
    fileType: "ZIP",
    popularity: 9,
  },
  {
    name: "Folio Personal Portfolio",
    category: "website-templates",
    seller: 1,
    shortDescription: "Minimal developer portfolio with case studies, blog and dark mode in Next.js.",
    description:
      "Folio is a fast, minimal portfolio for developers and designers built with Next.js and MDX. Write case studies and blog posts in Markdown, show projects with filterable tags, and deploy to any static host. Includes dark mode, RSS, Open Graph images and a contact form wired to any email service.",
    price: 19,
    tags: ["portfolio", "nextjs", "mdx", "blog", "developer"],
    software: ["Next.js", "Tailwind CSS"],
    fileType: "ZIP",
    popularity: 7,
  },
  {
    name: "Harbor Real Estate Website",
    category: "website-templates",
    seller: 0,
    shortDescription: "Property listing site template with search, map view and agent pages.",
    description:
      "Harbor gives real-estate agencies a polished website in a day. Includes property search with filters, list and map views, property detail pages with galleries and mortgage calculator, agent profiles and a contact flow. Delivered as a Figma file plus responsive HTML templates.",
    price: 34,
    tags: ["real estate", "listings", "html", "responsive", "agency"],
    software: ["Figma", "HTML"],
    fileType: "ZIP",
    popularity: 3,
  },
  {
    name: "Brewline Coffee Shop Template",
    category: "website-templates",
    seller: 0,
    shortDescription: "Warm, editorial website template for cafés and small restaurants.",
    description:
      "Brewline is a one-page and multi-page website template for cafés, bakeries and small restaurants. It includes menu sections, opening hours, location, gallery and online order call-to-actions. Typography pairs a classic serif with a clean grotesk for a warm, editorial feel.",
    price: 18,
    discountPrice: 14,
    tags: ["restaurant", "cafe", "menu", "small business", "html"],
    software: ["HTML", "CSS"],
    fileType: "ZIP",
    popularity: 2,
  },
  {
    name: "Eventide Conference Template",
    category: "website-templates",
    seller: 1,
    shortDescription: "Event and conference site with schedule, speakers and ticket tiers.",
    description:
      "Eventide is a Next.js template for meetups and conferences. Includes a multi-day schedule with tracks, speaker profiles, sponsor tiers, venue info and ticket pricing. Content lives in simple JSON files so organisers can update it without touching components.",
    price: 26,
    tags: ["event", "conference", "nextjs", "schedule", "tickets"],
    software: ["Next.js", "React"],
    fileType: "ZIP",
    status: "rejected",
    rejectionReason: "The preview images show placeholder text only. Please add real screenshots of the schedule and speaker pages.",
    popularity: 0,
  },
  // Source code — Stackforge
  {
    name: "Next Commerce Starter",
    category: "source-code",
    seller: 1,
    shortDescription: "Full-stack Next.js store with cart, Stripe checkout, admin and MongoDB.",
    description:
      "A production-ready e-commerce starter built with the Next.js App Router, TypeScript and MongoDB. Includes product catalog with filters, cart, Stripe Checkout with webhooks, order history, an admin area for products and orders, and email receipts. Comes with tests, seed data and deploy instructions for Vercel.",
    price: 79,
    discountPrice: 59,
    tags: ["nextjs", "ecommerce", "stripe", "mongodb", "typescript"],
    software: ["Next.js", "TypeScript", "MongoDB"],
    fileType: "ZIP",
    popularity: 10,
  },
  {
    name: "Express API Boilerplate",
    category: "source-code",
    seller: 1,
    shortDescription: "Modular Express + TypeScript API with auth, validation, logging and tests.",
    description:
      "Start every backend with the boring parts done. This boilerplate gives you a modular Express 5 + TypeScript structure, request validation with Zod, JWT auth with refresh tokens, role-based middleware, structured logging, rate limiting, OpenAPI docs and a Vitest suite. Docker and GitHub Actions configs included.",
    price: 39,
    tags: ["express", "nodejs", "api", "typescript", "boilerplate"],
    software: ["Node.js", "Express", "TypeScript"],
    fileType: "ZIP",
    popularity: 8,
  },
  {
    name: "React Native Habit Tracker",
    category: "source-code",
    seller: 1,
    shortDescription: "Complete Expo app with streaks, reminders, charts and offline storage.",
    description:
      "A complete habit tracker app built with Expo and React Native. Features daily and weekly habits, streaks, local notifications, progress charts, offline-first storage with SQLite and a clean, themeable UI. Great as a learning project or as the base for your own productivity app.",
    price: 45,
    discountPrice: 36,
    tags: ["react native", "expo", "mobile", "productivity", "sqlite"],
    software: ["React Native", "Expo"],
    fileType: "ZIP",
    popularity: 6,
  },
  {
    name: "Tailwind Component Snippets",
    category: "source-code",
    seller: 1,
    shortDescription: "180 copy-paste Tailwind CSS components for marketing sites and apps.",
    description:
      "A library of 180 responsive Tailwind CSS snippets: navbars, heroes, feature sections, pricing tables, forms, modals, tables and footers. Each snippet is available as plain HTML and as a React component, with dark mode variants and accessible markup.",
    price: 22,
    tags: ["tailwind", "components", "html", "react", "snippets"],
    software: ["Tailwind CSS", "React"],
    fileType: "ZIP",
    popularity: 9,
  },
  {
    name: "Chrome Extension Starter Kit",
    category: "source-code",
    seller: 1,
    shortDescription: "Manifest V3 extension template with React popup, options page and messaging.",
    description:
      "Build browser extensions without the setup pain. This kit uses Manifest V3, Vite and React for the popup and options pages, typed messaging between content scripts and the service worker, storage helpers and a build script that zips the extension for the Chrome Web Store.",
    price: 29,
    tags: ["chrome extension", "react", "vite", "manifest v3", "typescript"],
    software: ["React", "Vite", "TypeScript"],
    fileType: "ZIP",
    popularity: 4,
  },
  // Icons & illustrations — Lineplay
  {
    name: "Doodle Line Icons",
    category: "icons-illustrations",
    seller: 2,
    shortDescription: "1,200 hand-drawn line icons on a 24px grid in SVG, Figma and icon font.",
    description:
      "Doodle Line is a friendly icon family with a hand-drawn feel and consistent 1.5px strokes. 1,200 icons across 28 categories, each drawn on a 24px grid with adjustable stroke weight in Figma. Delivered as SVG, PNG, a Figma library and an icon font.",
    price: 28,
    discountPrice: 21,
    tags: ["icons", "line icons", "svg", "figma", "hand drawn"],
    software: ["Figma", "Illustrator"],
    fileType: "ZIP",
    popularity: 9,
  },
  {
    name: "Workspace Spot Illustrations",
    category: "icons-illustrations",
    seller: 2,
    shortDescription: "48 editable spot illustrations for empty states, onboarding and errors.",
    description:
      "Give your product personality with 48 spot illustrations designed for real UI moments: empty states, onboarding steps, success and error screens, and 404 pages. Colours are mapped to global swatches so you can recolour the whole set to your brand in seconds.",
    price: 32,
    tags: ["illustrations", "empty states", "onboarding", "vector", "ui"],
    software: ["Illustrator", "Figma"],
    fileType: "AI",
    popularity: 7,
  },
  {
    name: "Duotone Finance Icons",
    category: "icons-illustrations",
    seller: 2,
    shortDescription: "360 duotone icons for banking, crypto and accounting products.",
    description:
      "A specialised icon set for financial products: cards, transfers, invoices, charts, wallets, exchange and security. Each icon comes in duotone, solid and outline styles with matching keylines. Includes SVG sprites and React components.",
    price: 24,
    tags: ["icons", "finance", "duotone", "banking", "svg"],
    software: ["Figma", "Illustrator"],
    fileType: "ZIP",
    popularity: 5,
  },
  {
    name: "Animated Weather Icons",
    category: "icons-illustrations",
    seller: 2,
    shortDescription: "64 smooth animated weather icons as Lottie JSON and animated SVG.",
    description:
      "A complete set of 64 animated weather conditions, from clear skies to thunderstorms and fog, for day and night. Delivered as Lottie JSON for apps and as lightweight animated SVG for the web, with static fallbacks.",
    price: 16,
    tags: ["animated", "lottie", "weather", "icons", "svg"],
    software: ["After Effects", "Lottie"],
    fileType: "ZIP",
    popularity: 3,
  },
  {
    name: "Character Builder Pack",
    category: "icons-illustrations",
    seller: 2,
    shortDescription: "Mix-and-match vector characters with 400 parts, poses and outfits.",
    description:
      "Create unique characters for your website or app by combining heads, hairstyles, outfits, poses and props. 400 parts with consistent line weight and a palette of skin tones. Works in Figma and Illustrator.",
    price: 38,
    tags: ["characters", "illustration", "vector", "people", "figma"],
    software: ["Figma", "Illustrator"],
    fileType: "AI",
    status: "pending",
    popularity: 0,
  },
  // E-books — Polyroom
  {
    name: "Freelance Pricing Playbook",
    category: "e-books",
    seller: 4,
    shortDescription: "A 140-page guide to pricing creative work, writing proposals and raising rates.",
    description:
      "Stop guessing your rates. This playbook walks through value-based pricing, packaging services, writing proposals that close, handling scope creep and raising your rates with existing clients. Includes 12 proposal templates, a rate calculator spreadsheet and real case studies from working freelancers.",
    price: 24,
    discountPrice: 18,
    tags: ["freelance", "pricing", "business", "ebook", "proposals"],
    software: ["PDF Reader"],
    fileType: "PDF",
    popularity: 8,
  },
  {
    name: "Design Systems in Practice",
    category: "e-books",
    seller: 4,
    shortDescription: "From first tokens to a team-wide library: a practical design systems guide.",
    description:
      "A hands-on guide to starting and maintaining a design system in a small team. Covers design tokens, naming, component APIs, documentation, versioning and getting buy-in from engineering. Each chapter ends with a checklist you can apply to your own product.",
    price: 29,
    tags: ["design system", "tokens", "ebook", "ux", "documentation"],
    software: ["PDF Reader", "EPUB Reader"],
    fileType: "EPUB",
    popularity: 6,
  },
  {
    name: "The Portfolio Review Handbook",
    category: "e-books",
    seller: 4,
    shortDescription: "What hiring managers look for, with 20 annotated portfolio teardowns.",
    description:
      "Written with input from hiring managers at product companies, this handbook explains how portfolios are actually reviewed. Includes 20 annotated teardowns, case study structure templates and a checklist for presenting your work in interviews.",
    price: 15,
    tags: ["portfolio", "career", "design", "ebook", "hiring"],
    software: ["PDF Reader"],
    fileType: "PDF",
    popularity: 5,
  },
  // Presentations — Atelier Marques
  {
    name: "Pitch Deck Pro",
    category: "presentations",
    seller: 3,
    shortDescription: "Investor-ready pitch deck with 80 slides, charts and a storytelling guide.",
    description:
      "Pitch Deck Pro is built around the structure investors expect: problem, solution, market, traction, business model, team and ask. 80 slides with editable charts, device mockups and icon library, available for Keynote, PowerPoint and Google Slides. Includes a short guide on telling your story in ten minutes.",
    price: 36,
    discountPrice: 27,
    tags: ["pitch deck", "startup", "keynote", "powerpoint", "investors"],
    software: ["Keynote", "PowerPoint", "Google Slides"],
    fileType: "PPTX",
    popularity: 9,
  },
  {
    name: "Quarterly Report Slides",
    category: "presentations",
    seller: 3,
    shortDescription: "Clean business review template with KPI dashboards and roadmap slides.",
    description:
      "Present quarterly results with clarity. Includes KPI dashboard slides, revenue and funnel charts, team updates, roadmap timelines and appendix layouts. Master slides keep everything on-brand when your team adds new pages.",
    price: 22,
    tags: ["report", "business", "kpi", "powerpoint", "charts"],
    software: ["PowerPoint", "Google Slides"],
    fileType: "PPTX",
    popularity: 5,
  },
  {
    name: "Studio Portfolio Deck",
    category: "presentations",
    seller: 3,
    shortDescription: "Editorial Keynote deck for agencies to present case studies and credentials.",
    description:
      "An editorial, image-led Keynote template for creative studios. Present your process, team, case studies and services in a layout inspired by design magazines. 60 slides with smart image placeholders and smooth Magic Move transitions.",
    price: 28,
    tags: ["agency", "keynote", "portfolio", "case study", "editorial"],
    software: ["Keynote"],
    fileType: "KEY",
    popularity: 4,
  },
  {
    name: "Workshop Facilitation Kit",
    category: "presentations",
    seller: 3,
    shortDescription: "Slides and canvases for running design sprints and team workshops.",
    description:
      "Everything you need to run a five-day design sprint or a half-day workshop: agenda slides, timers, warm-up exercises, problem framing canvases, voting boards and retrospective templates. Works in Google Slides and PowerPoint.",
    price: 19,
    tags: ["workshop", "design sprint", "facilitation", "templates", "slides"],
    software: ["Google Slides", "PowerPoint"],
    fileType: "PPTX",
    popularity: 3,
  },
  // Fonts — Atelier Marques
  {
    name: "Grotto Sans",
    category: "fonts",
    seller: 3,
    shortDescription: "Geometric sans family in 9 weights with variable font and web licence.",
    description:
      "Grotto Sans is a geometric sans-serif with slightly squared curves that stays readable at small sizes and confident in headlines. 9 weights plus italics, a variable font, extended Latin support and tabular numbers. Includes desktop and web licences for one brand.",
    price: 45,
    discountPrice: 35,
    tags: ["font", "sans serif", "variable font", "typography", "branding"],
    software: ["Any OS"],
    fileType: "OTF",
    popularity: 7,
  },
  {
    name: "Marlowe Display Serif",
    category: "fonts",
    seller: 3,
    shortDescription: "High-contrast display serif for editorial headlines and luxury brands.",
    description:
      "Marlowe is a high-contrast display serif with sharp wedge serifs and elegant ligatures. Designed for magazine covers, packaging and luxury branding. Comes in 4 weights with alternates and stylistic sets.",
    price: 32,
    tags: ["font", "serif", "display", "editorial", "luxury"],
    software: ["Any OS"],
    fileType: "OTF",
    popularity: 4,
  },
  // 3D assets — Polyroom
  {
    name: "Low-Poly Island Pack",
    category: "3d-assets",
    seller: 4,
    shortDescription: "120 game-ready low-poly models: islands, trees, rocks, boats and props.",
    description:
      "Build stylised worlds quickly with 120 optimised low-poly models. Includes modular islands, trees, rocks, docks, boats, buildings and props, all sharing a single texture atlas. Exported for Blender, Unity and Unreal with LODs.",
    price: 34,
    discountPrice: 26,
    tags: ["3d", "low poly", "game assets", "blender", "unity"],
    software: ["Blender", "Unity", "Unreal Engine"],
    fileType: "BLEND",
    popularity: 7,
  },
  {
    name: "Device Mockup Studio",
    category: "3d-assets",
    seller: 4,
    shortDescription: "Render your designs on phones, laptops and tablets with studio lighting.",
    description:
      "A Blender scene collection for rendering product shots of your app or website. 24 device models with clay and realistic materials, three lighting setups and camera presets. Drop in a screenshot and render high-resolution mockups in minutes.",
    price: 29,
    tags: ["mockup", "3d", "devices", "blender", "render"],
    software: ["Blender"],
    fileType: "BLEND",
    popularity: 6,
  },
  {
    name: "Isometric Office Scenes",
    category: "3d-assets",
    seller: 4,
    shortDescription: "Isometric 3D rooms and characters for landing pages and explainer videos.",
    description:
      "Twelve isometric office and home-office scenes with characters, furniture and devices. Render stills in Blender or export the GLB files for interactive web scenes with three.js.",
    price: 27,
    tags: ["isometric", "3d", "illustration", "glb", "threejs"],
    software: ["Blender", "three.js"],
    fileType: "ZIP",
    popularity: 4,
  },
];

export const reviewComments: Record<number, string[]> = {
  5: [
    "Exactly what I needed. The files are well organised and everything was easy to customise.",
    "Saved me at least two weeks of work. The attention to detail is excellent.",
    "Beautiful quality and great documentation. I've already used it on two client projects.",
    "Clean, consistent and thoughtfully built. Worth every cent.",
    "The best asset I've bought this year. Support answered my question within a day.",
    "Super polished. My team adopted it immediately.",
  ],
  4: [
    "Really solid product. A couple of components could use more variants, but overall great.",
    "Very good value for the price. Setup instructions were clear.",
    "Great starting point. I tweaked the colours and it fit our brand perfectly.",
    "Well made and easy to use. Would love a few more examples in the next update.",
  ],
  3: [
    "Decent, but I expected a bit more depth for the price.",
    "Good foundation, though some files needed cleanup before I could use them.",
  ],
};
