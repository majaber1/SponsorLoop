import { query } from "./db";

export type ShowcaseEntity = {
  id: string;
  entityType: "sponsor" | "creator" | "event" | "podcast" | "exhibition" | "publisher";
  nameEn: string;
  nameAr?: string;
  slug: string;
  industry?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  website?: string;
  countryCode: string;
  city?: string;
  objectives: string[];
  targetAudience: string[];
  budgetRangeMin?: number;
  budgetRangeMax?: number;
  currency: string;
  packages: ShowcasePackage[];
  estimatedReach: number;
  audienceDemographics: Record<string, unknown>;
  isDemo: boolean;
  verificationStatus: "demo" | "pending" | "verified";
};

export type ShowcasePackage = {
  name: string;
  nameAr?: string;
  price: number;
  description: string;
  deliverables: string[];
  estimatedReach?: number;
  durationDays?: number;
  exclusivity?: string;
};

function rowToShowcase(r: Record<string, unknown>): ShowcaseEntity {
  return {
    id: r.id as string,
    entityType: r.entity_type as ShowcaseEntity["entityType"],
    nameEn: r.name_en as string,
    nameAr: r.name_ar as string | undefined,
    slug: r.slug as string,
    industry: r.industry as string | undefined,
    descriptionEn: r.description_en as string | undefined,
    descriptionAr: r.description_ar as string | undefined,
    logoUrl: r.logo_url as string | undefined,
    coverImageUrl: r.cover_image_url as string | undefined,
    website: r.website as string | undefined,
    countryCode: r.country_code as string,
    city: r.city as string | undefined,
    objectives: (r.objectives as string[]) ?? [],
    targetAudience: (r.target_audience as string[]) ?? [],
    budgetRangeMin: r.budget_range_min ? Number(r.budget_range_min) : undefined,
    budgetRangeMax: r.budget_range_max ? Number(r.budget_range_max) : undefined,
    currency: r.currency as string,
    packages: (r.packages as ShowcasePackage[]) ?? [],
    estimatedReach: Number(r.estimated_reach ?? 0),
    audienceDemographics: (r.audience_demographics as Record<string, unknown>) ?? {},
    isDemo: r.is_demo as boolean,
    verificationStatus: r.verification_status as ShowcaseEntity["verificationStatus"],
  };
}

export async function listShowcaseEntities(filter?: { entityType?: string }): Promise<ShowcaseEntity[]> {
  const conditions: string[] = ["is_demo = true"];
  const vals: unknown[] = [];
  if (filter?.entityType) {
    vals.push(filter.entityType);
    conditions.push(`entity_type = $${vals.length}`);
  }
  const result = await query<Record<string, unknown>>(
    `SELECT * FROM showcase_entities WHERE ${conditions.join(" AND ")} ORDER BY name_en`,
    vals,
  );
  return result.rows.map(rowToShowcase);
}

export async function getShowcaseEntity(slug: string): Promise<ShowcaseEntity | null> {
  const result = await query<Record<string, unknown>>(
    "SELECT * FROM showcase_entities WHERE slug = $1",
    [slug],
  );
  return result.rows[0] ? rowToShowcase(result.rows[0]) : null;
}

export const SHOWCASE_SPONSORS = [
  {
    slug: "deraah-perfumes",
    entity_type: "sponsor",
    name_en: "Deraah Perfumes",
    name_ar: "ديراه للعطور",
    industry: "Perfumes, beauty, lifestyle, and retail",
    description_en: "Leading Saudi perfume and beauty retailer with a strong presence across the Kingdom. Known for premium Arabian fragrances and lifestyle products.",
    description_ar: "متاجر العطور والجمال الرائدة في المملكة العربية السعودية. معروفة بالعطور العربية الفاخرة ومنتجات نمط الحياة.",
    website: "https://deraah.com.sa",
    country_code: "SA",
    city: "Riyadh",
    objectives: ["brand_awareness", "retail_sales", "audience_engagement", "product_promotion"],
    target_audience: ["18-45", "saudi_residents", "perfume_enthusiasts", "lifestyle_consumers", "gift_shoppers"],
    budget_range_min: 50000,
    budget_range_max: 500000,
    estimated_reach: 2000000,
    audience_demographics: {
      primaryAge: "25-35",
      gender: "mixed",
      interests: ["fragrances", "beauty", "lifestyle", "luxury", "gifting"],
      regions: ["Riyadh", "Jeddah", "Dammam", "Makkah", "Madinah"],
    },
  },
  {
    slug: "aws-saudi",
    entity_type: "sponsor",
    name_en: "Amazon Web Services (AWS)",
    name_ar: "خدمات أمازون ويب",
    industry: "Cloud computing and technology",
    description_en: "Global cloud computing platform with a growing presence in Saudi Arabia, supporting Vision 2030 digital transformation initiatives.",
    description_ar: "منصة الحوسبة السحابية العالمية مع حضور متزايد في المملكة العربية السعودية، تدعم مبادرات التحول الرقمي لرؤية 2030.",
    website: "https://aws.amazon.com",
    country_code: "SA",
    city: "Riyadh",
    objectives: ["technology_awareness", "developer_engagement", "enterprise_leads", "event_visibility"],
    target_audience: ["developers", "tech_professionals", "CTOs", "startups", "enterprise_IT", "cloud_architects"],
    budget_range_min: 100000,
    budget_range_max: 2000000,
    estimated_reach: 5000000,
    audience_demographics: {
      primaryAge: "22-45",
      gender: "mixed",
      interests: ["cloud_computing", "technology", "programming", "AI_ML", "digital_transformation"],
      regions: ["Saudi Arabia", "GCC", "MENA"],
    },
  },
  {
    slug: "saudia-ice-cream",
    entity_type: "sponsor",
    name_en: "Saudia Ice Cream",
    name_ar: "آيسكريم السعودية",
    industry: "Food and beverages",
    description_en: "Popular Saudi ice cream brand known for quality dairy products and family-friendly treats across the Kingdom.",
    description_ar: "علامة آيسكريم سعودية شهيرة معروفة بمنتجات الألبان عالية الجودة والحلويات المناسبة للعائلة.",
    website: "https://saudia-dairy.com",
    country_code: "SA",
    city: "Riyadh",
    objectives: ["consumer_awareness", "family_engagement", "product_sampling", "retail_promotion"],
    target_audience: ["families", "children", "teenagers", "food_enthusiasts", "retail_shoppers"],
    budget_range_min: 30000,
    budget_range_max: 300000,
    estimated_reach: 3000000,
    audience_demographics: {
      primaryAge: "5-45",
      gender: "mixed",
      interests: ["food", "family", "desserts", "outdoor_activities", "entertainment"],
      regions: ["Riyadh", "Jeddah", "Dammam", "all Saudi cities"],
    },
  },
] as const;

export const SHOWCASE_SEEKERS = [
  {
    slug: "tech-pulse-podcast",
    entity_type: "podcast",
    name_en: "Tech Pulse Podcast",
    name_ar: "بودكاست نبض التقنية",
    industry: "Technology and digital media",
    description_en: "A leading Arabic-language technology podcast covering cloud computing, AI, startups, and digital transformation in the MENA region. Weekly episodes with industry leaders and innovators.",
    description_ar: "بودكاست تقني رائد باللغة العربية يغطي الحوسبة السحابية والذكاء الاصطناعي والشركات الناشئة والتحول الرقمي في منطقة الشرق الأوسط.",
    country_code: "SA",
    city: "Riyadh",
    objectives: ["content_monetization", "audience_growth", "industry_partnerships"],
    target_audience: ["tech_professionals", "developers", "entrepreneurs", "students", "IT_managers"],
    estimated_reach: 150000,
    audience_demographics: {
      primaryAge: "22-40",
      gender: "75% male, 25% female",
      interests: ["technology", "programming", "startups", "AI", "cloud"],
      listeningPlatforms: ["Apple Podcasts", "Spotify", "YouTube", "Anghami"],
    },
    packages: [
      { name: "Episode Sponsorship", nameAr: "رعاية حلقة", price: 8000, description: "Pre-roll and mid-roll ad spots in a single episode", deliverables: ["60-second pre-roll", "90-second mid-roll", "Show notes mention", "Social media post"], estimatedReach: 15000, durationDays: 7 },
      { name: "Monthly Sponsorship", nameAr: "رعاية شهرية", price: 25000, description: "Sponsorship across all episodes in a calendar month (4 episodes)", deliverables: ["Pre-roll in 4 episodes", "Mid-roll in 4 episodes", "Dedicated social posts", "Newsletter feature", "Host endorsement"], estimatedReach: 60000, durationDays: 30 },
      { name: "Exclusive Technology Partner", nameAr: "شريك تقني حصري", price: 80000, description: "Quarter-long exclusive technology category sponsorship", deliverables: ["Category exclusivity for 3 months", "Co-branded content series", "Guest expert episodes", "Event co-hosting", "Custom landing page", "Quarterly performance report"], estimatedReach: 180000, durationDays: 90, exclusivity: "Technology category" },
      { name: "Branded Content", nameAr: "محتوى مخصص", price: 15000, description: "Custom episode featuring sponsor's product or service", deliverables: ["Full dedicated episode", "Product deep-dive", "Social media campaign", "YouTube video"], estimatedReach: 20000, durationDays: 14 },
    ],
  },
  {
    slug: "bakers-forum",
    entity_type: "exhibition",
    name_en: "Bakers Forum Exhibition",
    name_ar: "ملتقى الخبازين",
    industry: "Food, exhibitions, and commercial events",
    description_en: "Annual exhibition bringing together bakery professionals, suppliers, and food enthusiasts. Features live demonstrations, workshops, and business networking.",
    description_ar: "معرض سنوي يجمع المتخصصين في المخابز والموردين وعشاق الطعام. يتضمن عروض حية وورش عمل وشبكات أعمال.",
    country_code: "SA",
    city: "Riyadh",
    objectives: ["exhibitor_sales", "attendee_engagement", "industry_networking", "brand_visibility"],
    target_audience: ["bakery_owners", "food_suppliers", "food_enthusiasts", "restaurant_owners", "families"],
    estimated_reach: 50000,
    audience_demographics: {
      primaryAge: "25-55",
      gender: "mixed",
      interests: ["baking", "food_industry", "culinary_arts", "business_networking", "family_entertainment"],
      expectedAttendees: 12000,
      exhibitors: 150,
    },
    packages: [
      { name: "Title Sponsorship", nameAr: "الرعاية الرئيسية", price: 200000, description: "Premier brand visibility as the event's title sponsor", deliverables: ["Event naming rights", "Main stage branding", "VIP area naming", "All marketing materials", "10 exhibition booths", "Opening ceremony speech", "Press conference participation"], estimatedReach: 50000, durationDays: 3, exclusivity: "Title sponsor — one only" },
      { name: "Gold Sponsorship", nameAr: "الرعاية الذهبية", price: 100000, description: "High-visibility sponsorship with premium positioning", deliverables: ["Stage branding", "5 exhibition booths", "Workshop hosting rights", "Digital signage", "Social media features", "VIP access passes"], estimatedReach: 35000, durationDays: 3 },
      { name: "Silver Sponsorship", nameAr: "الرعاية الفضية", price: 50000, description: "Strong brand presence throughout the event", deliverables: ["2 exhibition booths", "Brochure distribution", "Event program listing", "Social media mentions", "Attendee bag insert"], estimatedReach: 20000, durationDays: 3 },
      { name: "Exhibition Booth", nameAr: "جناح عرض", price: 15000, description: "Standard exhibition booth with branding", deliverables: ["3x3m branded booth", "Power and WiFi", "Event listing", "2 exhibitor badges"], estimatedReach: 5000, durationDays: 3 },
      { name: "Product Sampling", nameAr: "تذوق المنتجات", price: 25000, description: "Dedicated sampling area for product demonstrations", deliverables: ["Sampling station", "Staff support", "Branded sampling area", "Product photography", "Social media coverage"], estimatedReach: 8000, durationDays: 3 },
    ],
  },
  {
    slug: "shein-campaign",
    entity_type: "creator",
    name_en: "SHEIN",
    name_ar: "شي إن",
    industry: "Fashion and e-commerce",
    description_en: "Hypothetical digital campaign exploring co-marketing and sponsorship partnerships in the Saudi fashion and lifestyle market. This is a demonstration scenario — SHEIN is not represented as actually seeking sponsorship through SponsorLoop.",
    description_ar: "حملة رقمية افتراضية لاستكشاف شراكات التسويق المشترك والرعاية في سوق الأزياء ونمط الحياة السعودي. هذا سيناريو توضيحي — لا تمثل شي إن كباحثة فعلية عن رعاية عبر سبونسرلوب.",
    country_code: "SA",
    city: "Riyadh",
    objectives: ["brand_partnerships", "co_marketing", "audience_crossover", "content_collaboration"],
    target_audience: ["young_women", "fashion_enthusiasts", "online_shoppers", "social_media_users", "trend_followers"],
    estimated_reach: 10000000,
    audience_demographics: {
      primaryAge: "16-30",
      gender: "80% female, 20% male",
      interests: ["fashion", "beauty", "lifestyle", "online_shopping", "social_media"],
      platforms: ["Instagram", "TikTok", "Snapchat"],
    },
    packages: [
      { name: "Co-Marketing Campaign", nameAr: "حملة تسويق مشترك", price: 150000, description: "Joint marketing campaign with cross-promotion", deliverables: ["Co-branded content", "Cross-platform promotion", "Shared audience targeting", "Performance reporting"], estimatedReach: 500000, durationDays: 30 },
      { name: "Influencer Collaboration", nameAr: "تعاون مع المؤثرين", price: 75000, description: "Influencer-driven content series", deliverables: ["5 influencer posts", "Story takeovers", "Discount codes", "Engagement tracking"], estimatedReach: 200000, durationDays: 14 },
    ],
  },
] as const;

export async function seedShowcaseEntities(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const allEntities = [...SHOWCASE_SPONSORS, ...SHOWCASE_SEEKERS];

  for (const entity of allEntities) {
    const existing = await query<{ id: string }>(
      "SELECT id FROM showcase_entities WHERE slug = $1",
      [entity.slug],
    );
    if (existing.rows.length > 0) {
      skipped++;
      continue;
    }

    await query(
      `INSERT INTO showcase_entities (
        entity_type, name_en, name_ar, slug, industry,
        description_en, description_ar, website, country_code, city,
        objectives, target_audience, budget_range_min, budget_range_max,
        packages, estimated_reach, audience_demographics,
        is_demo, verification_status
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11::jsonb, $12::jsonb, $13, $14,
        $15::jsonb, $16, $17::jsonb,
        true, 'demo'
      )`,
      [
        entity.entity_type, entity.name_en, entity.name_ar, entity.slug, entity.industry,
        entity.description_en, entity.description_ar, "website" in entity ? entity.website : null, entity.country_code, entity.city,
        JSON.stringify(entity.objectives), JSON.stringify(entity.target_audience),
        "budget_range_min" in entity ? (entity as any).budget_range_min : null,
        "budget_range_max" in entity ? (entity as any).budget_range_max : null,
        JSON.stringify("packages" in entity ? entity.packages : []),
        entity.estimated_reach,
        JSON.stringify(entity.audience_demographics),
      ],
    );
    created++;
  }

  return { created, skipped };
}
