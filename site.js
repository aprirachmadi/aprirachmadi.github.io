/* ============================================================
   Apri Rachmadi — home page interactions
   - Project data (single configurable source) + rendering
   - Mobile nav menu, scroll-spy
   - Formspree contact form
   Canvases live in js/fields.js, the opening in js/opening.js and
   scroll motion in js/motion.js.
   ============================================================ */

const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(location.search).get("motion") === "reduce";
if (REDUCED_MOTION) document.documentElement.classList.add("reduce-motion");

/* ---------------- Canvas fields (js/fields.js) ---------------- */
let signal = null; // handed to motion.js so the opening can restart the field from empty
// A canvas failure must never stop the rest of this file (motion, projects, form) from running.
try {
  if (typeof window.initSignalField === "function") {
    signal = initSignalField(document.getElementById("signalCanvas"), { reduced: REDUCED_MOTION });
    signal.start();
  }
  if (typeof window.initTokenField === "function") {
    const tokens = initTokenField(document.getElementById("tokenCanvas"), { reduced: REDUCED_MOTION, host: document.getElementById("contact") });
    tokens.start();
  }
} catch (err) {
  console.error("Canvas fields failed to start", err);
}

/* ---------------- Scroll motion (js/motion.js) ----------------
   motion.js owns reveals (adds .on to .rv). If it is missing or failed to load,
   show everything at once so no content stays hidden. */
if (typeof window.initMotion === "function") {
  initMotion({ reduced: REDUCED_MOTION, signal });
} else {
  document.querySelectorAll(".rv").forEach((el) => el.classList.add("on"));
}

/* ---------------- Mobile nav menu ---------------- */
(function () {
  const nav = document.querySelector(".nav");
  const btn = nav && nav.querySelector(".nav__menu");
  if (!btn) return;
  function setOpen(open) {
    nav.classList.toggle("nav--open", open);
    btn.setAttribute("aria-expanded", String(open));
  }
  btn.addEventListener("click", () => setOpen(!nav.classList.contains("nav--open")));
  nav.querySelectorAll(".nav__links a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("nav--open")) { setOpen(false); btn.focus(); }
  });
})();

/* ---------------- Project data (single configurable source) ---------------- */
const PROJECTS = [
  {
    id: "tilik-agent",
    title: "Tilik",
    description: "Indonesian public-data questions answered from BPS, BNPB, BMKG, Bapanas, and SiPongi sources",
    sub: "Multi-source agent with MCP connectors and auditable provenance",
    tech: ["Python", "LangGraph", "FastAPI", "MCP", "PostgreSQL", "pgvector", "React"],
    image: "assets/project/tilik-agent.jpg",
    categories: ["ai agents"],
    featured: true,
    metric: "5 official source connectors",
    year: "2026",
    methods: "LangGraph routing to per-source MCP servers, read-only SQL tools, pgvector retrieval, and cited evidence checks",
    longDescription: "Tilik answers questions about Indonesian public data. It routes each question to its own BPS, BNPB, BMKG, Bapanas, or SiPongi MCP server. BPS reads published observations and SP2020 passages, BNPB reads synchronized disaster aggregates, and BMKG reads official live feeds. Bapanas reads consumer food prices and SiPongi reads satellite hotspot counts, each live and from a daily monthly sync. Every answer includes cited source links and retrieval times, and comparison questions can also return a chart.",
    feats: ["Routes each question to the right source MCP server", "Reads BPS observations and SP2020 passages with read-only SQL and pgvector retrieval", "Returns cited answers with retrieval times and charts"],
    outcomes: ["Answers carry source links, freshness details, and evidence IDs", "Cited evidence IDs are checked against what was retrieved", "Pipeline status and bounded retrieval failures remain explicit"],
    results: ["Task completion: 73%", "Argument correctness: 81%", "LLM-judge vs. human agreement: task completion 91%, argument correctness 48%"],
    links: [{ type: "case-study", url: "projects/tilik-agent/" }, { type: "github", url: "https://github.com/aprirachmadi/tilik-agent" }, { type: "demo", url: "https://tilikagent.frhvn.my.id/" }],
  },
  {
    id: "rulebook",
    title: "Rulebook",
    description: "Agentic labeling that drafts, tests, and versions its own guideline rules",
    sub: "Offline multi-agent loop with a human-approved guideline",
    tech: ["Python", "FastAPI", "React", "Ollama", "PaddleOCR", "pytest"],
    image: "assets/project/rulebook.jpg",
    categories: ["ai agents"],
    featured: true,
    metric: "3 local models, human-approved guideline rules",
    year: "2026",
    methods: "Three-model word-level voting, disagreement clustering, agent-drafted rules, gold-set verification, human approval",
    longDescription: "Rulebook is an agentic labeling system that runs fully offline on one consumer GPU. Three small local models label Indonesian shop receipts from CORD v2. When they disagree, an orchestrator agent picks the clusters, a diagnoser works out the cause, and a rule writer drafts one new rule for the labeling guideline. A code verifier measures the rule against a gold set, and a human approves, edits, or rejects it in a web UI. Approved rules create a new guideline version and the batch is relabeled under it. The agent harness is written from scratch, with typed tools, an approval gate, and a JSONL audit trace.",
    feats: ["Three local labelers with word-level votes and confidence", "Orchestrator, diagnoser, and rule-writer agents with a code verifier", "Review queue and trace viewer in a web UI"],
    outcomes: ["Two live loops took the guideline from v1 to v4 with human approvals", "Numbers are parsed in code, not by a model", "Agents never see the evaluation labels"],
    results: ["All-3-agree accuracy on the 10 receipts the rules were written from, v2 to v4: 84.6% to 87.4% (in-sample)"],
    links: [{ type: "case-study", url: "projects/rulebook/" }, { type: "github", url: "https://github.com/aprirachmadi/rulebook" }],
  },
  {
    id: "dispatch",
    title: "Dispatch",
    description: "AI-assisted IT triage with a human review workbench",
    sub: "Retrieved context, generated assessments, and revision-aware unsent drafts",
    tech: ["Python", "FastAPI", "MCP", "SQLite", "DeepEval", "Langfuse"],
    image: "public/projects/dispatch/images/console.png",
    categories: ["ai agents"],
    featured: true,
    metric: "33/40 all-field label matches",
    year: "2026",
    methods: "MCP context retrieval, separate classification and drafting, revision-checked review",
    longDescription: "Dispatch gathers ticket and company context through MCP, retrieves historical resolutions, classifies the issue and drafts a response. A technician edits the saved draft and approves the exact reviewed revision. Approval never sends. This is a local demo using synthetic IT scenarios.",
    feats: ["Retrieves context and historical resolutions", "Keeps original issue, assessment and draft together", "Rejects stale edits and approvals"],
    outcomes: ["40-case read-only MCP generation run on synthetic fixtures", "Human-reviewed drafts remain unsent", "Saved evaluations include per-case outputs and judge reasons"],
    results: ["All-field classification match: 82.5% (33/40)", "Urgent-case recall: 8/9", "Draft correctness/safety judge mean: 0.805 (0–1; uncalibrated)"],
    links: [{ type: "case-study", url: "projects/dispatch/" }, { type: "github", url: "https://github.com/aprirachmadi/dispatch" }],
  },
  {
    id: "rottom-chat",
    title: "Rottom-Chat",
    description: "Grounded competitive Pokémon answers and autonomous agent battles",
    sub: "Engine-verified mechanics with structurally isolated AI Seats",
    tech: ["Python", "FastAPI", "TypeScript", "Pokémon Showdown", "Langfuse"],
    image: "assets/project/rottom-chat.png",
    categories: ["ai agents"],
    featured: true,
    metric: "Engine-verified battle mechanics",
    year: "2026",
    methods: "Versioned knowledge snapshots, Pokémon Showdown verification, and Seat-scoped tool calling",
    longDescription: "Rottom-Chat answers competitive Pokémon questions from versioned game data and verifies mechanical claims against the same Pokémon Showdown engine that powers its Arena. The Arena runs a Double Battle between two autonomous AI Seats whose tools expose only legally knowable information, while public justifications, replays, and scoped post-game analysis make each battle traceable.",
    feats: ["Verifies competitive answers against versioned game data", "Runs live Double Battles between structurally isolated AI Seats", "Records public justifications, replays, and post-game analysis"],
    outcomes: ["Chat and Arena share the same mechanics engine", "Seat-scoped tools prevent access to opponent-private state", "A deterministic release gate covers the backend, Showdown engine, and frontend"],
    links: [{ type: "github", url: "https://github.com/aprirachmadi/rottom-chat" }],
  },
  {
    id: "geo-lens",
    title: "Geo-Lens",
    description: "Full-resolution satellite change detection with a Siamese U-Net",
    sub: "Geospatial computer vision and deployable inference",
    tech: ["Python", "PyTorch", "CUDA", "FastAPI", "Next.js"],
    image: "public/projects/geo-lens/images/geo-lens-app.png",
    categories: ["computer vision"],
    featured: true,
    metric: "1024 × 1024 change masks",
    year: "2026",
    methods: "Siamese U-Net, PyTorch, deterministic geographic validation",
    longDescription: "Geo-Lens compares earlier and later satellite observations and produces a pixel-aligned binary mask showing where construction or land-cover change occurred. It operates at the source 1024 × 1024 resolution. The repository includes dataset-contract validation, configurable training, untouched-test evaluation, prediction export, an inference API, a frontend, tests, and deployment documentation.",
    feats: ["Compares paired A/B satellite observations", "Produces full-resolution binary change masks", "Includes reproducible train, evaluate, predict, and serve workflows"],
    outcomes: ["1024 × 1024 output masks", "Public demo and sample prediction gallery", "Tests covering the data contract and pipeline components"],
    results: ["Held-out LEVIR-CD test split: 128 image pairs", "F1 / Dice: 0.8451", "Intersection over Union: 0.7317", "Precision: 0.7811", "Recall: 0.9204", "Pixel accuracy: 0.9828"],
    links: [{ type: "case-study", url: "projects/geo-lens/" }, { type: "github", url: "https://github.com/aprirachmadi/geo-lens" }, { type: "demo", url: "https://geo-lens-urban.rachmadiapri.workers.dev/" }],
  },
  {
    id: "ingfo-loker",
    title: "Ingfo-Loker",
    description: "AI job discovery, ranking, and proposal drafting on autopilot",
    sub: "Verified search agent with human-controlled delivery",
    tech: ["Python", "Pydantic", "FastAPI", "Telegram", "GitHub Actions", "SQLite"],
    image: "assets/project/ingfo-loker.svg",
    categories: ["data science"],
    featured: false,
    metric: "Twice-daily automated digests",
    year: "2026",
    methods: "Search agent, deterministic verification, LLM ranking, evidence-backed proposal drafting",
    longDescription: "Ingfo-Loker searches the open web for relevant AI/ML opportunities based on a configurable brief. It verifies job pages, removes duplicates, filters for remote roles, ranks new opportunities with an LLM, and drafts tailored proposals using matching GitHub repositories as evidence. Telegram delivery and persistent history keep final submission human-controlled.",
    feats: ["Fetch ladder with stale-listing checks", "Deterministic remote filtering and deduplication", "Scheduled automation with graceful degradation"],
    outcomes: ["Complete search-to-digest pipeline with dashboard persistence", "Twice-daily scheduled automation", "Human-in-the-loop proposal workflow"],
    links: [{ type: "github", url: "https://github.com/aprirachmadi/ingfo-loker" }],
  },
  {
    id: "recall-learning",
    title: "Recall",
    description: "Lecture recordings turned into searchable study material",
    sub: "Grounded transcription, notes, concepts, and adaptive quizzes",
    tech: ["TypeScript", "Next.js", "Prisma", "SQLite", "NextAuth", "Vitest"],
    image: "assets/project/recall-learning.svg",
    categories: ["nlp"],
    featured: false,
    metric: "6 swappable STT providers",
    year: "2026",
    methods: "Provider-agnostic speech-to-text plus transcript-grounded LLM analysis",
    longDescription: "Recall turns an uploaded lecture recording into a searchable transcript, summary, structured study notes, key concepts, and a multiple-choice quiz. Private workspaces isolate each user's courses, lectures, quiz results, and processing state. Generated material is derived from the transcript, and quiz difficulty adapts to learner answers.",
    feats: ["Authenticated private workspaces", "Six interchangeable speech-to-text providers", "Transcript-grounded summaries and adaptive quizzes"],
    outcomes: ["Complete v1 upload-to-study workflow", "Study artifacts and results persisted through Prisma", "Tests, linting, type checking, and production build documented"],
    links: [{ type: "github", url: "https://github.com/aprirachmadi/recall-learning" }],
  },
  {
    id: "satellite-precipitation-nowcasting",
    title: "Satellite Imagery Precipitation Nowcasting",
    description: "Precipitation estimates from geostationary satellite imagery",
    sub: "Satellite-only nowcasting with geographic validation",
    tech: ["Python", "PyTorch", "CUDA", "rasterio", "scikit-learn"],
    image: "assets/project/satellite-precipitation-nowcasting.svg",
    categories: ["data science"],
    featured: false,
    metric: "41 × 41 precipitation grid",
    year: "2026",
    methods: "Scratch compact U-Net, log-target modeling, GroupKFold, isotonic calibration",
    longDescription: "This project predicts a 41 × 41 precipitation grid from up to three recent geostationary satellite observations. It uses physically motivated infrared and water-vapor features, a scratch-built compact U-Net, log-target modeling, and competition-aligned RMSE evaluation. Geographic holdout and train-only normalization keep validation leakage-aware.",
    feats: ["Maps three satellite families to shared channels", "Supports geographic holdout and GroupKFold validation", "Produces calibrated GeoTIFF submission archives"],
    outcomes: ["Complete train, evaluate, predict, calibrate, and package workflow", "Competition-shaped 41 × 41 float32 GeoTIFF outputs", "Leakage-aware validation and train-only normalization"],
    links: [{ type: "github", url: "https://github.com/aprirachmadi/satellite-imagery-precipitation-nowcasting" }],
  },
  {
    id: "sirekap-ocr",
    title: "Vote Detection on SIREKAP Forms",
    description: "YOLOv8 + TrOCR pipeline reading 2024 election tally forms",
    sub: "Detection + OCR for election forms",
    tech: ["Python", "YOLOv8", "PyTorch", "TrOCR", "Transformers"],
    image: "assets/project/sirekap.png",
    categories: ["computer vision"],
    featured: false,
    metric: "0.8% CER",
    year: "2024",
    methods: "YOLOv8 detection + TrOCR recognition",
    longDescription:
      "An end-to-end computer-vision pipeline for reading vote tallies straight off Indonesia's 2024 SIREKAP election forms. A YOLOv8 detector first locates each vote bounding box on the scanned form, then a TrOCR transformer transcribes the handwritten digits inside it into machine-readable numbers. The two stages were trained and tuned separately, chained together, and wrapped in an interactive Streamlit demo so anyone can upload a form image and see the detected boxes alongside the recognised counts. The approach took first place at the Gammafest Data Science Competition 2024.",
    feats: [
      "YOLOv8 detects vote regions at 88.7% mAP50-95",
      "TrOCR reads digits at a 0.8% character error rate",
      "Shipped as an interactive Streamlit demo",
    ],
    outcomes: [
      "88.7% mAP50-95 detection accuracy",
      "0.8% character error rate (CER) on transcription",
      "1st place — Gammafest Data Science Competition 2024 (IPB)",
    ],
    links: [
      { type: "github", url: "https://github.com/aprirachmadi/sirekap-ocr" },
      { type: "streamlit", url: "https://sirekap-ocr-pemilu2024.streamlit.app/" },
    ],
  },
  {
    id: "hoax-classification",
    title: "Indonesian Political Hoax Detection",
    description: "IndoBERT NLP model flagging political misinformation",
    sub: "Misinformation detection with IndoBERT",
    tech: ["Python", "PyTorch", "Transformers", "IndoBERT"],
    image: "assets/project/hoax.png",
    categories: ["nlp"],
    featured: false,
    metric: "99% accuracy",
    year: "2023",
    methods: "Fine-tuned IndoBERT (BERT for Indonesian)",
    longDescription:
      "An NLP system for flagging misinformation in Indonesian political news, built with PyTorch and Hugging Face Transformers on top of a pre-trained IndoBERT language model. IndoBERT — a BERT variant pre-trained on large Indonesian corpora — was fine-tuned on a labelled dataset of legitimate and hoax political articles, letting the model pick up the subtle linguistic cues that separate genuine reporting from fabricated stories. The final classifier reached 99% accuracy, showing how transfer learning from a strong, language-specific model makes hoax detection viable even with a modest labelled dataset.",
    feats: [
      "Fine-tuned IndoBERT on real vs. hoax political news",
      "99% accuracy on Indonesian-language articles",
      "Built on a SOTA pre-trained Indonesian language model",
    ],
    outcomes: ["Acquired 99% classification accuracy"],
    links: [
      { type: "github", url: "https://github.com/aprirachmadi/Indonesian-Political-News-Hoax" },
    ],
  },
  {
    id: "fire-smoke",
    title: "Fire & Smoke Classification",
    description: "Vision Transformer classifier robust to noisy imagery",
    sub: "Image classification with Vision Transformers",
    tech: ["Python", "Hugging Face", "PyTorch", "cv2"],
    image: "assets/project/fire-smoke.jpg",
    categories: ["computer vision"],
    featured: false,
    metric: "90% accuracy",
    methods: "Vision Transformer (ViT)",
    longDescription:
      "An image-classification model that sorts visual scenes into four classes — fire, smoke, fire-smoke, and none — using a Vision Transformer (ViT) fine-tuned through Hugging Face. The dataset was deliberately difficult: many images were low-resolution, visually ambiguous, class-imbalanced, or corrupted with white noise, conditions that mirror the real surveillance footage where early fire detection matters most. Careful preprocessing and augmentation kept the ViT robust to that noise, and the final model reached 90% accuracy, making it a credible early-warning component for fire-and-smoke monitoring.",
    feats: [
      "ViT classifying fire / smoke / fire-smoke / none",
      "Handled noisy, low-quality, imbalanced images",
      "Reached 90% accuracy on a hard dataset",
    ],
    challenges: ["Bad image quality", "Imbalanced dataset", "Images corrupted with white noise"],
    outcomes: ["Acquired 90% classification accuracy"],
    links: [{ type: "github", url: "https://github.com/aprirachmadi" }],
  },
  {
    id: "nids",
    title: "Network Intrusion Detection (NIDS)",
    description: "LightGBM classifier on the CIC-IDS 2017 dataset",
    sub: "ML-based cybersecurity threat detection",
    tech: ["Python", "scikit-learn", "LightGBM", "pandas", "Matplotlib"],
    image: "assets/project/nids.png",
    categories: ["data science"],
    featured: false,
    metric: "88.6% F1-macro",
    year: "2023",
    dataset: "CIC-IDS 2017",
    longDescription:
      "A machine-learning network intrusion detection system (NIDS) trained on the CIC-IDS 2017 dataset, which captures realistic benign traffic alongside a broad range of modern cyber-attacks. The workflow covered thorough data preprocessing, exploratory data analysis to understand the traffic features, and handling of severe class imbalance before training a LightGBM gradient-boosting classifier across the many attack categories. The resulting model achieved a macro F1-score of 88.59%, showing it can distinguish multiple intrusion types — not just the most common ones — and flag potential cybersecurity threats reliably.",
    feats: [
      "EDA + preprocessing on CIC-IDS 2017",
      "LightGBM classifier across attack types",
      "88.59% macro F1-score",
    ],
    challenges: ["Highly imbalanced dataset"],
    outcomes: ["Achieved 88.59% macro F1-score"],
    links: [
      { type: "ppt", url: "https://www.canva.com/design/DAFzwdGqk9I/Gm2wSNS3_8p36L63YsCU2Q/edit" },
    ],
  },
  {
    id: "vehicle-counting",
    title: "Vehicle Detection & Counting",
    description: "Multi-gate vehicle tracking & counting with YOLOv8",
    sub: "Real-time multi-gate vehicle analytics",
    tech: ["Python", "YOLOv8", "PyTorch", "Supervision"],
    image: "assets/project/vehicle-counting.png",
    categories: ["computer vision"],
    featured: false,
    methods: "Pretrained YOLOv8 + Supervision tracking",
    longDescription:
      "A multi-gate vehicle detection and counting system built on YOLOv8 and the Supervision library. The pipeline detects and tracks vehicles frame by frame in a video, assigns each one a persistent track ID, and increments a counter whenever a vehicle crosses one of several predefined virtual gate lines — so traffic can be measured per lane or per direction. Built on pretrained YOLOv8 weights, it reliably tracked and counted cars and buses through every gate, the kind of analytics useful for traffic monitoring and road-usage studies.",
    feats: [
      "Tracks cars & buses through predefined gates",
      "Counts vehicles crossing each gate line",
      "Built on pretrained YOLOv8 + Supervision",
    ],
    challenges: ["Inconsistent detection across video frames"],
    outcomes: ["Reliably tracked and counted every car and bus through each gate"],
    links: [{ type: "github", url: "https://github.com/aprirachmadi/VehicleCounting" }],
  },
  {
    id: "carbon-emission",
    title: "Carbon Emission Prediction",
    description: "Random-forest regression on fuel-consumption data",
    sub: "Fuel-consumption regression",
    tech: ["Python", "scikit-learn", "pandas", "Matplotlib"],
    image: "assets/project/carbon.png",
    categories: ["data science"],
    featured: false,
    metric: "R\u00b2 0.99",
    year: "2024",
    dataset: "Canada Fuel Consumption 2024",
    longDescription:
      "A regression project predicting vehicle fuel consumption — and the carbon emissions tied to it — using the Canada Fuel Consumption 2024 dataset. After data cleaning, exploratory data analysis, and feature engineering on attributes such as engine size, cylinder count, and fuel type, a Random Forest Regressor was trained to estimate consumption. The model achieved an R-squared of 0.99, meaning it explains almost all of the variance in fuel use and can serve as a quick proxy for estimating a vehicle's environmental footprint.",
    feats: [
      "Canada Fuel Consumption 2024 dataset",
      "Preprocessing + EDA + feature engineering",
      "Random Forest Regressor, R\u00b2 of 0.99",
    ],
    outcomes: ["Achieved a remarkable R\u00b2 value of 0.99"],
    links: [{ type: "github", url: "https://github.com/aprirachmadi/carbon-emission" }],
  },
  {
    id: "garbage-classification",
    title: "Garbage Classification Web App",
    description: "Streamlit app sorting organic vs. anorganic waste",
    sub: "Image classification deployed on Streamlit",
    tech: ["Python", "TensorFlow", "Streamlit", "cv2"],
    image: "assets/project/garbage.jpg",
    categories: ["computer vision"],
    featured: false,
    year: "2025",
    metric: "88% accuracy",
    longDescription:
      "A computer-vision web app that classifies waste images into organic and anorganic categories to support recycling and waste sorting. A convolutional neural network was trained in TensorFlow on a labelled garbage dataset, then served through an interactive Streamlit interface where a user can upload a photo and instantly receive a prediction — no installation or technical knowledge required. Packaging the model as a lightweight web app turns a research notebook into something an everyday user can actually try, and the classifier reached 88% accuracy.",
    feats: [
      "CNN classifier: organic vs. anorganic waste",
      "Served as an interactive Streamlit web app",
      "88% classification accuracy",
    ],
    challenges: ["Imbalanced dataset"],
    outcomes: ["Acquired 88% accuracy"],
    links: [
      { type: "github", url: "https://github.com/aprirachmadi/klasifikasi-sampah-2" },
      { type: "streamlit", url: "https://klasifikasi-sampah-2.streamlit.app/" },
    ],
  },
  {
    id: "golden-section",
    title: "Golden Section Search Optimization",
    description: "Optimizing Holt's double exponential smoothing",
    sub: "Numerical optimization for time-series smoothing",
    tech: ["Python", "NumPy", "pandas", "Matplotlib"],
    image: "assets/project/golden-section.png",
    categories: ["data science"],
    featured: false,
    year: "2025",
    longDescription:
      "A numerical-optimization study that applies the Golden Section Search method to tune the smoothing parameters of Holt's Double Exponential Smoothing model for time-series forecasting. Rather than relying on a black-box solver, parameter selection is framed as a one-dimensional search that iteratively narrows the interval containing the optimum, minimising forecast error in a transparent, easy-to-follow way. The search-based optimizer reached forecasting accuracy on par with an existing optimization method while staying simple and interpretable — a clean illustration of classical optimization applied to a practical forecasting task.",
    feats: [
      "Golden Section Search for Holt model parameters",
      "Matches existing optimizers' performance",
      "Applied to double exponential smoothing",
    ],
    outcomes: [
      "Built an optimization model for the Double Exponential Smoothing Holt model rivaling an existing optimizer",
    ],
    links: [{ type: "github", url: "https://github.com/aprirachmadi/Optimization-Methods" }],
  },
];

/* ---------------- Skills (stack index) ----------------
   The six domains and their tools, exactly as the old skill cards listed them.
   "Used in" is computed from PROJECTS[].tech, never typed by hand. */
const SKILLS = [
  { domain: "Languages", tools: ["Python", "TypeScript", "SQL", "R"] },
  { domain: "AI Agents & LLMs", tools: ["LangGraph", "LangChain", "Tool Calling", "RAG", "LLM Evaluation", "Langfuse"] },
  { domain: "ML / Deep Learning", tools: ["PyTorch", "TensorFlow", "Transformers", "scikit-learn", "LightGBM"] },
  { domain: "Computer Vision", tools: ["YOLOv8 / YOLO11", "TrOCR", "PaddleOCR", "MobileNet", "OpenCV"] },
  { domain: "Data & Retrieval", tools: ["PostgreSQL", "pgvector", "SQLite", "ChromaDB", "pandas", "NumPy"] },
  { domain: "Serving & Apps", tools: ["FastAPI", "Flask", "React", "Node.js", "Streamlit", "Docker"] },
];

/* SKILLS:RENDER:START (pure string builder; tests/static-projects-sync.cjs runs this same code
   to write the static no-JS copy in index.html) */
// Names are compared case- and punctuation-insensitively ("PyTorch" = "pytorch", "Node.js" = "nodejs").
// Aliases only join spellings of the same library; nothing broader is inferred.
const TOOL_ALIASES = {
  "YOLOv8 / YOLO11": ["YOLOv8", "YOLO11"],
  OpenCV: ["OpenCV", "cv2"],
};
function toolKey(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "");
}
// Where each skill was actually used. A project counts when its tech list names the tool
// (exact library match), or when the work itself required it, judged from what the project
// and role entries describe, not from word matching:
//   RAG / tool calling / LLM evaluation are what the agent projects and GDP Labs are built on;
//   React, Next.js and TypeScript front ends run on Node.js; SQLite, PostgreSQL and Prisma mean SQL;
//   pandas work means NumPy; deployed services and production pipelines ship in Docker;
//   a statistics degree means R.
const SKILL_EVIDENCE = {
  Python: { roles: ["job-gdp-labs", "job-spil", "job-braincore", "job-bangkit"] },
  TypeScript: { projects: ["tilik-agent", "rulebook", "geo-lens"] },
  SQL: { projects: ["tilik-agent", "dispatch", "ingfo-loker", "recall-learning"], roles: ["job-gdp-labs", "job-braincore"] },
  R: { roles: ["job-undip"] },
  LangChain: { roles: ["job-spil"] },
  "Tool Calling": { projects: ["tilik-agent", "rulebook", "dispatch", "rottom-chat", "ingfo-loker"] },
  RAG: { projects: ["tilik-agent", "dispatch", "rottom-chat"], roles: ["job-gdp-labs", "job-spil"] },
  "LLM Evaluation": { projects: ["tilik-agent", "rulebook", "dispatch", "rottom-chat"], roles: ["job-gdp-labs"] },
  TensorFlow: { roles: ["job-bangkit"] },
  Transformers: { projects: ["fire-smoke"] },
  "scikit-learn": { roles: ["job-gdp-labs", "job-braincore"] },
  "YOLOv8 / YOLO11": { roles: ["job-spil"] },
  TrOCR: { roles: ["job-undip"] },
  PaddleOCR: { roles: ["job-spil"] },
  MobileNet: { roles: ["job-spil"] },
  ChromaDB: { roles: ["job-spil"] },
  pandas: { roles: ["job-gdp-labs", "job-braincore"] },
  NumPy: { projects: ["nids", "carbon-emission", "satellite-precipitation-nowcasting", "geo-lens"], roles: ["job-gdp-labs", "job-braincore"] },
  Flask: { roles: ["job-spil"] },
  React: { projects: ["tilik-agent", "rulebook"] },
  "Node.js": { projects: ["tilik-agent", "rulebook", "rottom-chat", "geo-lens", "recall-learning"] },
  Docker: { projects: ["tilik-agent", "dispatch", "rottom-chat", "ingfo-loker"], roles: ["job-gdp-labs"] },
};
function projectsUsing(tool, projects) {
  const keys = (TOOL_ALIASES[tool] || [tool]).map(toolKey);
  const extra = (SKILL_EVIDENCE[tool] || {}).projects || [];
  return projects
    .map((p, i) => ({ p, n: i + 1 }))
    .filter(({ p }) => (p.tech || []).some((t) => keys.includes(toolKey(t))) || extra.includes(p.id));
}
function rolesUsing(tool, roles) {
  const ids = (SKILL_EVIDENCE[tool] || {}).roles || [];
  return roles.map((r, i) => ({ r, n: i + 1 })).filter(({ r }) => ids.includes(r.id));
}
function skillIndexHTML(skills, projects, roles) {
  roles = roles || [];
  const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const pad = (n) => String(n).padStart(2, "0");
  const N = projects.length;
  const R = roles.length;
  const tools = skills.reduce((a, g) => a + g.tools.length, 0);
  const out = [
    `<div class="si__strip"><p><b>${tools}</b> tools</p><p><b>${skills.length}</b> domains</p><p><b>${N}</b> projects</p>${R ? `<p><b>${R}</b> roles &amp; studies</p>` : ""}</div>`,
    `<p class="si__key" data-decor aria-hidden="true"><span><i></i>Projects</span>${R ? `<span><i class="role"></i>Roles &amp; studies</span>` : ""}</p>`,
    `<table class="si__table" role="table" aria-labelledby="skillsLabel" style="--n:${N + R}">`,
    `<thead role="rowgroup"><tr class="si__cols" role="row"><th class="si__c-tool" scope="col" role="columnheader">Tool</th><th class="si__c-cat" scope="col" role="columnheader">Category</th><th class="si__c-used" scope="col" role="columnheader"><span class="si__c-label">Used in</span><span class="si__legend" data-decor aria-hidden="true"><i>Projects</i><i>Roles</i></span></th></tr></thead>`,
  ];
  skills.forEach((g, gi) => {
    out.push(`<tbody class="si__group" role="rowgroup" style="--rows:${g.tools.length}">`);
    out.push(`<tr class="si__ghead rv" role="row"><th scope="rowgroup" colspan="3" role="rowheader"><div class="si__gin"><span class="si__gnum" data-decor aria-hidden="true">${pad(gi + 1)}</span><span class="si__gname">${esc(g.domain)}</span><span class="si__gmeta">${g.tools.length} tools</span></div></th></tr>`);
    g.tools.forEach((t, k) => {
      const used = projectsUsing(t, projects);
      const usedR = rolesUsing(t, roles);
      const on = new Set(used.map((u) => u.n));
      const onR = new Set(usedR.map((u) => u.n));
      let dots = "";
      for (let i = 1; i <= N; i++) dots += on.has(i) ? '<i class="on"></i>' : "<i></i>";
      for (let i = 1; i <= R; i++) dots += onR.has(i) ? '<i class="on role"></i>' : '<i class="role"></i>';
      const links = used
        .map(({ p, n }) => `<a href="#pt-${esc(p.id)}" data-pid="${esc(p.id)}" data-col="${n}" data-t="${esc(p.title)}">${pad(n)}<span class="sr-only"> ${esc(p.title)}</span></a>`)
        .concat(usedR.map(({ r, n }) => `<a class="si__role" href="#${esc(r.id)}" data-col="${N + n}" data-t="${esc(r.label)}">${esc(r.label)}</a>`))
        .join("");
      const total = used.length + usedR.length;
      out.push(
        `<tr class="si__row rv${total ? "" : " si__row--zero"}" role="row" style="--k:${k}"><th class="si__tool" scope="row" role="rowheader">${esc(t)}</th><td class="si__cat" role="cell">${esc(g.domain)}</td><td class="si__used" role="cell"><span class="si__count">${total || "—"}</span><span class="si__dots" aria-hidden="true">${dots}</span><span class="si__links">${links}</span></td></tr>`
      );
    });
    out.push(`</tbody>`);
  });
  out.push(`</table>`);
  return out.join("\n");
}
// Roles = the Experience entries (jobs, the Bangkit cohort and the degree), read from the page itself.
function rolesFromHTML(html) {
  return [...String(html).matchAll(/<article class="job" id="([^"]+)">([\s\S]*?)<\/article>/g)].map((m) => {
    const org = (m[2].match(/<span class="job__org">([\s\S]*?)<\/span>/) || [, ""])[1];
    const label = org.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/^\s*·\s*/, "").replace(/\s*\(.*\)\s*$/, "").trim();
    return { id: m[1], label, text: m[2].replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ") };
  });
}
/* SKILLS:RENDER:END */

/* ---------------- Category taxonomy ---------------- */
const CATEGORY_LABELS = {
  "ai agents": "AI Agents",
  "computer vision": "Computer Vision",
  nlp: "NLP",
  "data science": "Data Science",
};

const LINK_LABELS = {
  "case-study": "Read case study",
  github: "GitHub Repository",
  ppt: "Presentation",
  streamlit: "Live Demo",
  demo: "Live Demo",
};

/* ---------------- Scroll-spy (active nav tracking + "02 / 06" progress) ---------------- */
(function () {
  const sections = document.querySelectorAll("section[id]");
  const navLinks = document.querySelectorAll(".nav__links a");
  if (!sections.length || !navLinks.length) return;
  const brand = document.querySelector(".nav__brand");
  const prog = document.createElement("span");
  prog.className = "nav__prog";
  prog.setAttribute("aria-hidden", "true"); // the active nav link already carries this for everyone
  if (brand) brand.insertAdjacentElement("afterend", prog);
  const pad = (n) => String(n).padStart(2, "0");
  function setProgress(id) {
    const i = [...navLinks].findIndex((l) => l.getAttribute("href") === "#" + id);
    if (i < 0) { prog.classList.remove("on"); return; } // the hero has no number
    prog.innerHTML = "<b>" + pad(i + 1) + "</b><span> / " + pad(navLinks.length) + "</span>";
    prog.classList.add("on");
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute("id");
          navLinks.forEach((link) => {
            link.classList.toggle("active", link.getAttribute("href") === `#${id}`);
          });
          setProgress(id);
        }
      });
    },
    { rootMargin: "-40% 0px -55% 0px" }
  );
  sections.forEach((section) => observer.observe(section));
})();

/* ---------------- Image fallback ---------------- */
function attachFallback(img, title, phClass) {
  img.addEventListener("error", () => {
    const ph = document.createElement("div");
    ph.className = phClass;
    ph.textContent = title;
    if (img.parentNode) img.parentNode.replaceChild(ph, img);
  });
}

/* ---------------- Project rendering ----------------
   #projectSpotlight (PROJECTS[0]), #projectCards (PROJECTS[1..2]), #projectFilters
   and #projectIndex (all rows, numbered in PROJECTS order). index.html carries a
   static copy of all of it for crawlers and no-JS readers; this replaces it. */
function mk(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function linkButtons(p) {
  const actions = mk("div", "project__actions");
  (p.links || []).forEach((link) => {
    const a = mk("a", "btn", LINK_LABELS[link.type] || link.type);
    a.href = link.url;
    if (!link.url.startsWith("projects/")) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    actions.appendChild(a);
  });
  return actions;
}

function projectImage(p, cls) {
  const img = mk("img", cls);
  img.src = p.image;
  img.alt = p.title;
  img.loading = "lazy";
  attachFallback(img, p.title, cls + " " + cls + "--ph");
  return img;
}

function tagRow(p) {
  const top = mk("div", "pcard__top");
  top.appendChild(mk("span", "project__tag", CATEGORY_LABELS[p.categories[0]] || p.categories[0]));
  if (p.year) top.appendChild(mk("span", "project__year", p.year));
  return top;
}

function renderSpotlight(p) {
  const art = mk("article", "pspot rv");
  art.dataset.id = p.id;
  const media = mk("div", "pspot__media");
  if (p.image) media.appendChild(projectImage(p, "pspot__img"));
  if (p.metric) media.appendChild(mk("p", "pspot__metric", p.metric));
  art.appendChild(media);
  const body = mk("div", "pspot__body");
  body.appendChild(tagRow(p));
  body.appendChild(mk("h3", "pspot__title", p.title));
  if (p.sub) body.appendChild(mk("p", "project__sub", p.sub));
  body.appendChild(mk("p", "pspot__desc", p.description));
  body.appendChild(linkButtons(p));
  art.appendChild(body);
  return art;
}

function renderCard(p) {
  const art = mk("article", "pcard rv");
  art.dataset.id = p.id;
  const media = mk("div", "pcard__media");
  if (p.image) media.appendChild(projectImage(p, "pcard__img"));
  art.appendChild(media);
  art.appendChild(tagRow(p));
  art.appendChild(mk("h3", "pcard__title", p.title));
  if (p.metric) art.appendChild(mk("p", "pcard__metric", p.metric));
  art.appendChild(mk("p", "pcard__desc", p.description));
  art.appendChild(linkButtons(p));
  return art;
}

function renderIndexRow(p, n) {
  const row = mk("article", "prow");
  row.dataset.id = p.id;
  row.dataset.categories = p.categories.join("|");
  if (p.featured) row.dataset.featured = "true";

  const toggle = mk("button", "prow__toggle");
  toggle.type = "button";
  toggle.id = "pt-" + p.id;
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "pd-" + p.id);
  toggle.appendChild(mk("span", "prow__n", String(n).padStart(2, "0")));
  toggle.appendChild(mk("span", "prow__title", p.title));
  toggle.appendChild(mk("span", "prow__cat", CATEGORY_LABELS[p.categories[0]] || p.categories[0]));
  toggle.appendChild(mk("span", "prow__year", p.year || ""));
  toggle.appendChild(mk("span", "prow__metric", p.metric || ""));
  if (p.featured) toggle.appendChild(mk("span", "prow__feat", "Featured"));
  toggle.insertAdjacentHTML(
    "beforeend",
    '<svg class="prow__chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5 8 10.5 13 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
  row.appendChild(toggle);
  row.appendChild(buildDetail(p, toggle.id));

  toggle.addEventListener("click", () => {
    const opening = !row.classList.contains("open");
    if (opening) document.querySelectorAll(".prow.open").forEach((r) => r !== row && setOpen(r, false));
    setOpen(row, opening);
  });
  return row;
}

function setOpen(row, open) {
  row.classList.toggle("open", open);
  row.querySelector(".prow__toggle").setAttribute("aria-expanded", String(open));
  row.querySelector(".project__detail").inert = !open;
}

/* Filters touch only #projectIndex rows; numbering stays that of PROJECTS. */
let indexFilter = "featured";
function setIndexFilter(key) {
  indexFilter = key;
  document.querySelectorAll("#projectFilters .filter-pill").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.filter === key));
    b.classList.toggle("active", b.dataset.filter === key);
  });
  document.querySelectorAll("#projectIndex .prow").forEach((row) => {
    const show = key === "all" || (key === "featured" ? !!row.dataset.featured : row.dataset.categories.split("|").includes(key));
    row.hidden = !show;
    if (!show && row.classList.contains("open")) setOpen(row, false);
  });
}

function buildFilters(el) {
  const cats = [...new Set(PROJECTS.flatMap((p) => p.categories))];
  [{ key: "featured", label: "Featured" }, { key: "all", label: "All" }, ...cats.map((c) => ({ key: c, label: CATEGORY_LABELS[c] || c }))].forEach((pill) => {
    const btn = mk("button", "filter-pill", pill.label);
    btn.type = "button";
    btn.dataset.filter = pill.key;
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => setIndexFilter(pill.key));
    el.appendChild(btn);
  });
}

/* Desktop only: hovering a row floats its image beside the pointer. */
function initRowPreview(index) {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const box = mk("div", "prow-preview");
  box.setAttribute("aria-hidden", "true");
  const img = mk("img");
  img.alt = "";
  img.addEventListener("error", () => box.classList.remove("on"));
  box.appendChild(img);
  document.body.appendChild(box);
  const byId = Object.fromEntries(PROJECTS.map((p) => [p.id, p]));
  index.addEventListener("mouseover", (e) => {
    const row = e.target.closest(".prow");
    const p = row && byId[row.dataset.id];
    if (!p || !p.image || e.target.closest(".project__detail")) return box.classList.remove("on");
    if (img.getAttribute("src") !== p.image) img.src = p.image;
    box.classList.add("on");
  });
  index.addEventListener("mouseleave", () => box.classList.remove("on"));
  index.addEventListener("mousemove", (e) => {
    box.style.transform = `translate(${Math.min(e.clientX + 24, window.innerWidth - 340)}px, ${Math.max(e.clientY - 90, 8)}px)`;
  });
}

(function () {
  const spot = document.getElementById("projectSpotlight");
  const cards = document.getElementById("projectCards");
  const filters = document.getElementById("projectFilters");
  const index = document.getElementById("projectIndex");
  if (!spot || !cards || !filters || !index) return;
  [spot, cards, filters, index].forEach((e) => (e.innerHTML = ""));
  spot.appendChild(renderSpotlight(PROJECTS[0]));
  PROJECTS.slice(1, 3).forEach((p) => cards.appendChild(renderCard(p)));
  buildFilters(filters);
  PROJECTS.forEach((p, i) => index.appendChild(renderIndexRow(p, i + 1)));
  setIndexFilter("featured"); // owner: the index opens on Featured; links to other projects switch to All
  initRowPreview(index);
  if (typeof window.revealAll === "function") revealAll(); // motion.js already ran; reveal what is in view now
})();

/* ---------------- Skills index: render + interactions ----------------
   Links point at #pt-<id> (the project index row); clicking one opens that row first,
   then motion.js scrolls to it. Hovering or focusing a project number lights that
   project's whole stack: its column of dots and every row that uses it. */
function openProjectRow(id) {
  const row = document.querySelector('#projectIndex .prow[data-id="' + id + '"]');
  if (!row) return;
  if (row.hidden) setIndexFilter("all");
  document.querySelectorAll("#projectIndex .prow.open").forEach((r) => r !== row && setOpen(r, false));
  setOpen(row, true);
}

function rolesFromPage(doc) {
  const exp = doc.getElementById("experience");
  return exp ? rolesFromHTML(exp.innerHTML) : [];
}

(function () {
  const el = document.getElementById("skillIndex");
  if (!el) return;
  el.innerHTML = skillIndexHTML(SKILLS, PROJECTS, rolesFromPage(document));
  const rows = [...el.querySelectorAll(".si__row")];
  let col = null;
  function focusCol(c) {
    if (c === col) return;
    col = c;
    el.classList.toggle("si--focus", !!c);
    el.querySelectorAll(".is-col, .is-hit").forEach((n) => n.classList.remove("is-col", "is-hit"));
    if (!c) return;
    rows.forEach((r) => {
      const d = r.querySelector(".si__dots i:nth-child(" + c + ")");
      if (d) d.classList.add("is-col");
      if (d && d.classList.contains("on")) r.classList.add("is-hit");
    });
    el.querySelectorAll('.si__links a[data-col="' + c + '"]').forEach((a) => a.classList.add("is-hit"));
  }
  const colOf = (t) => { const a = t.closest && t.closest(".si__links a"); return a ? a.dataset.col : null; };
  el.addEventListener("mouseover", (e) => focusCol(colOf(e.target)));
  el.addEventListener("mouseleave", () => focusCol(null));
  el.addEventListener("focusin", (e) => focusCol(colOf(e.target)));
  el.addEventListener("focusout", (e) => { if (!el.contains(e.relatedTarget)) focusCol(null); });
  el.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-pid]");
    if (a) openProjectRow(a.dataset.pid);
  });
  if (typeof window.revealAll === "function") revealAll();
  else el.querySelectorAll(".rv").forEach((n) => n.classList.add("on"));
})();

function buildDetail(p, labelledBy) {
  const detail = document.createElement("div");
  detail.className = "project__detail";
  detail.id = "pd-" + p.id;
  detail.setAttribute("role", "region");
  detail.setAttribute("aria-labelledby", labelledBy);
  detail.inert = true;

  const clip = document.createElement("div");
  clip.className = "project__detail-clip";
  const grid = document.createElement("div");
  grid.className = "project__detail-grid";

  const main = document.createElement("div");
  if (p.image) main.appendChild(projectImage(p, "project__img"));
  if (p.sub) main.appendChild(mk("p", "project__sub", p.sub));
  main.appendChild(mk("p", "project__lede", p.description));
  const ovH = document.createElement("h4");
  ovH.textContent = "Project Overview";
  main.appendChild(ovH);
  const ovP = document.createElement("p");
  ovP.className = "project__detail-desc";
  ovP.textContent = p.longDescription || p.description;
  main.appendChild(ovP);

  const metaPairs = [
    ["Role", p.role],
    ["Team", p.team],
    ["Dataset", p.dataset],
    ["Methods", p.methods],
  ].filter(([, v]) => v);
  if (metaPairs.length) {
    const meta = document.createElement("dl");
    meta.className = "project__meta";
    metaPairs.forEach(([k, v]) => {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      div.appendChild(dt);
      div.appendChild(dd);
      meta.appendChild(div);
    });
    main.appendChild(meta);
  }
  const feats = listBlock("Features", p.feats);
  if (feats) main.appendChild(feats);
  if (p.tech && p.tech.length) {
    const tech = mk("div", "project__tech");
    p.tech.forEach((t) => tech.appendChild(mk("span", "", t)));
    main.appendChild(tech);
  }
  grid.appendChild(main);

  const side = document.createElement("div");
  if (p.links && p.links.length) side.appendChild(linkButtons(p));
  [
    listBlock("Outcomes & Impact", p.outcomes),
    listBlock("Challenges", p.challenges),
    listBlock("Results", p.results),
  ].forEach((b) => b && side.appendChild(b));
  grid.appendChild(side);

  clip.appendChild(grid);
  detail.appendChild(clip);
  return detail;
}

/* ---------------- Detail content helpers ---------------- */
function clean(arr) {
  return (arr || []).map((s) => (s || "").trim()).filter(Boolean);
}

function listBlock(heading, items) {
  const cleaned = clean(items);
  if (!cleaned.length) return null;
  const block = document.createElement("div");
  block.className = "project__block";
  const h4 = document.createElement("h4");
  h4.textContent = heading;
  block.appendChild(h4);
  const ul = document.createElement("ul");
  cleaned.forEach((it) => {
    const li = document.createElement("li");
    li.textContent = it;
    ul.appendChild(li);
  });
  block.appendChild(ul);
  return block;
}

/* ---------------- Copy email ---------------- */
function initCopyEmail(a) {
  if (!a) return;
  const status = document.createElement("span");
  status.className = "contact__copied";
  status.setAttribute("aria-live", "polite");
  a.insertAdjacentElement("afterend", status);
  let timer;
  a.addEventListener("click", (e) => {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return; // mailto: works normally
    e.preventDefault();
    navigator.clipboard.writeText("rachmadiapri@gmail.com").then(
      () => {
        status.textContent = "Copied";
        clearTimeout(timer);
        timer = setTimeout(() => { status.textContent = ""; }, 2000);
      },
      () => { window.location.href = a.href; }
    );
  });
}
initCopyEmail(document.querySelector(".contact__email"));

/* ---------------- Contact form (Formspree) ---------------- */
const form = document.getElementById("contactForm");
const ok = document.getElementById("formOk");
if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const btn = form.querySelector("button[type='submit']");
    const original = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
    ok.classList.remove("show", "error");
    try {
      const res = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        ok.textContent = "Thanks — your message is on its way. I'll get back to you shortly.";
        ok.classList.add("show");
        form.reset();
      } else {
        ok.textContent = "That didn't go through. Please email me directly at rachmadiapri@gmail.com.";
        ok.classList.add("show", "error");
      }
    } catch (err) {
      ok.textContent = "Network problem — please email me directly at rachmadiapri@gmail.com.";
      ok.classList.add("show", "error");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = original; }
      setTimeout(() => ok.classList.remove("show"), 8000);
    }
  });
}
