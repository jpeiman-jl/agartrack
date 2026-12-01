export const impactFallback = {
  trees_monitored: 120,
  plots: 4,
  investors: 8,
  photos_recorded: 0
};

export type PublicImpactStats = typeof impactFallback;

export const homeSteps = [
  {
    number: "01",
    label: "Invest",
    title: "Choose your starting point",
    description: "Review the project, understand the risks, and decide whether an agarwood investment fits your goals."
  },
  {
    number: "02",
    label: "Plant",
    title: "A tree takes root",
    description: "Planting and plot details begin a record that can be followed as the tree grows."
  },
  {
    number: "03",
    label: "Monitor",
    title: "Follow field updates",
    description: "Measurements, health notes, and photos help show what has changed since the last visit."
  },
  {
    number: "04",
    label: "Harvest",
    title: "Make decisions with care",
    description: "Readiness depends on the tree and local requirements. Timelines and outcomes are not guaranteed."
  }
] as const;

export const homeFeatures = [
  {
    number: "01",
    icon: "⌗",
    title: "A QR for each record",
    description: "Scan a tree or plot label to open its public progress page—without exposing investor details.",
    className: "feature-qr"
  },
  {
    number: "02",
    icon: "⌁",
    title: "Growth, in context",
    description: "See height and diameter measurements arranged as a timeline, not isolated numbers.",
    className: "feature-chart"
  },
  {
    number: "03",
    icon: "◉",
    title: "Photos with a history",
    description: "Compare field photos alongside the records and notes collected over time.",
    className: "feature-photos"
  },
  {
    number: "04",
    icon: "✳",
    title: "Thoughtful reminders",
    description: "Rule-based suggestions can highlight a missed update or a tree that may need attention.",
    className: "feature-insights"
  },
  {
    number: "05",
    icon: "↗",
    title: "A private investor view",
    description: "Sign in to follow only the trees assigned to your account, with access controlled by role.",
    className: "feature-portal"
  }
] as const;

export const sampleTestimonials = [
  {
    quote: "Sample testimonial: “I want to understand what is happening in the field between updates.”",
    name: "Sample investor",
    role: "Illustrative placeholder"
  },
  {
    quote: "Sample testimonial: “Seeing measurements and photos together makes the timeline easier to follow.”",
    name: "Sample grower",
    role: "Illustrative placeholder"
  },
  {
    quote: "Sample testimonial: “A clear tree record gives our conversations a useful starting point.”",
    name: "Sample partner",
    role: "Illustrative placeholder"
  }
] as const;

export const homeBlogPreviews = [
  {
    category: "FIELD GUIDE",
    title: "What Is Agarwood (Gaharu) and Why Is It So Valuable?",
    excerpt: "A primer on Aquilaria, the fragrant resin known as gaharu, and why quality and provenance matter.",
    readingTime: "6 min read",
    visual: "blog-resin"
  },
  {
    category: "GROWTH NOTES",
    title: "From Seedling to Harvest: The Agarwood Growth Timeline",
    excerpt: "A careful look at the long cultivation journey, changing field conditions, and the limits of estimates.",
    readingTime: "7 min read",
    visual: "blog-growth"
  },
  {
    category: "TREE CARE",
    title: "Reading Your Tree's Growth Chart",
    excerpt: "Understand height, diameter, health observations, and the value of measurements made consistently.",
    readingTime: "5 min read",
    visual: "blog-chart"
  }
] as const;

export const homeFaqs = [
  {
    question: "Is agarwood investment risk-free?",
    answer: "No. Tree growth, resin formation, harvest timing, operating costs, and market demand can vary. Any projection is an estimate, and returns are not guaranteed. Review project documents and seek independent financial advice before investing."
  },
  {
    question: "How long does agarwood take to grow?",
    answer: "Aquilaria is a long-term crop. Growth and harvest timing depend on species, site, care, local rules, and the tree's condition. Broad timelines are estimates, not promises for an individual tree."
  },
  {
    question: "What does AgarTrack monitor?",
    answer: "Depending on the field update, a tree record may include measurement dates, height, trunk diameter, health, inoculation details, notes, and photos. Records reflect observations entered by the plantation team."
  },
  {
    question: "What can I see by scanning a QR code?",
    answer: "A public QR page shows limited, non-sensitive tree or plot information and its available progress history. Investor names, contact details, and financial information are not shown."
  },
  {
    question: "What is inoculation?",
    answer: "Inoculation is a management practice that introduces a stimulus into a suitable Aquilaria tree to encourage a defensive resin response. Methods and outcomes vary, and resin formation is not assured."
  }
] as const;
