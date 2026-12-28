import { NewsArticle } from '../types';

export const CURATED_ARTICLES: NewsArticle[] = [
  {
    id: 'congestion-pricing-cities',
    title: 'Cities Test Dynamic Road Pricing as Commuters Weigh Speed Against Cost',
    source: 'Civic Ledger',
    author: 'Elena Morales',
    publishedAt: 'Dec 28, 2026',
    category: 'Urban Policy',
    readTime: '5 min read',
    imageUrl: '/src/assets/images/news_urban_transit_1798480645417.jpg',
    imageAlt: 'Electric tram gliding down a rain-slicked city avenue alongside evening commuter traffic',
    summary:
      'A growing wave of metropolitan transit authorities are replacing flat peak-hour tolls with real-time congestion pricing, cutting bus delays by nearly a fifth while sparking fierce debate over fairness for outer-ring workers.',
    paragraphs: [
      'Across four mid-sized metropolitan corridors, city transportation boards have quietly shifted from fixed rush-hour tolls to dynamic pricing sensors that adjust entry fees every fifteen minutes based on live lane speeds. Early municipal audits show average bus trip times along downtown trunk routes have improved by 18 percent since September.',
      'Revenue from the variable fees—projected at $142 million annually across the pilot cities—is legally ring-fenced for high-frequency electric streetcars, late-night bus corridors, and station accessibility upgrades. Transit planners argue that predictable street speeds make public transport viable for riders who previously kept a second car out of necessity.',
      'Yet the policy has drawn sharp resistance from suburban tradespeople, hospital shift workers, and small freight operators who say flexible schedules are a luxury they do not have. Delivery contractors report paying up to $26 more per vehicle on stormy weekdays when sudden traffic spikes trigger peak rate tiers.',
      'Several city council members have proposed income-indexed rebates and off-peak commercial exemptions, though fiscal analysts warn that carving out too many waivers could dilute both the traffic reduction and the dedicated transit funding stream. A regional referendum on making the pilots permanent is scheduled for May.',
    ],
    starterQuestions: [
      'Who carries the heaviest burden under dynamic road pricing?',
      'Could income-indexed rebates fix the fairness debate?',
      'Play devil’s advocate against congestion tolls',
    ],
  },
  {
    id: 'creative-licensing-opt-out',
    title: 'Newsrooms and Independent Artists Clash Over Opt-Out Rules for AI Training',
    source: 'The Meridian',
    author: 'David Okafor',
    publishedAt: 'Dec 27, 2026',
    category: 'Media & Tech',
    readTime: '4 min read',
    imageUrl: '/src/assets/images/news_creative_studio_1798480646509.jpg',
    imageAlt: 'Illustrator desk with charcoal sketches, drafting tools, and a digital drawing display by a sunlit window',
    summary:
      'Regulators are weighing whether publishers and visual artists must actively opt out of automated dataset collection or whether model developers should secure explicit licensing before training begins.',
    paragraphs: [
      'A draft digital copyright framework released this week has widened a rift between major media conglomerates, independent illustrators, and open-research laboratories. At the center of the dispute is a single default setting: should publicly posted creative work be trainable unless marked restricted, or protected unless explicitly licensed?',
      'Large publishing groups have struck multi-year licensing compacts worth tens of millions of dollars, arguing that verified journalism requires sustainable compensation to survive falling referral traffic. Independent cartoonists and regional newspapers, however, say bilateral deals leave smaller creators with almost no bargaining power.',
      'Academic researchers and open-weight model startups counter that an opt-in-only regime would effectively hand a permanent monopoly to a handful of giant platforms capable of buying blanket archive rights. They advocate for standardized machine-readable attribution registries paired with a collective royalty pool.',
      'Legal scholars note that whichever default lawmakers select will reshape how culture is shared online, potentially nudging independent creators behind paywalls or spurring a new wave of cooperative licensing guilds.',
    ],
    starterQuestions: [
      'Why is opt-in vs. opt-out such a pivotal legal default?',
      'Would a collective royalty pool actually help independent artists?',
      'How does this affect smaller open-research teams?',
    ],
  },
  {
    id: 'four-day-public-services',
    title: 'Four-Day Week Pilots Show Productivity Gains, Yet Public Service Gaps Persist',
    source: 'Public Works Review',
    author: 'Hannah Lindqvist',
    publishedAt: 'Dec 26, 2026',
    category: 'Work & Economy',
    readTime: '5 min read',
    imageUrl: '/src/assets/images/news_civic_workplace_1798480646694.jpg',
    imageAlt: 'Sunlit modern public hall and civic workspace with wooden tables and staff collaborating',
    summary:
      'After an eighteen-month municipal trial of a 32-hour workweek at full pay, departments reported sharply lower staff turnover and faster permit approvals—while front-desk wait times on Fridays drew resident complaints.',
    paragraphs: [
      'Eighteen months after twelve local government departments transitioned 2,400 salaried employees to a four-day, 32-hour week with no reduction in pay, an independent audit confirms that core output held steady or improved across nine of the twelve agencies. Building permit reviews dropped from fourteen days to nine, and annual staff turnover fell by 31 percent.',
      'Department heads credited the gains to aggressive meeting reductions, clearer asynchronous handoffs, and lower burnout among caseworkers. Recruitment applications for hard-to-fill civil engineering and social work roles nearly doubled compared with neighboring counties.',
      'Friction surfaced most visibly in citizen-facing offices. Despite staggered A/B team rosters meant to keep civic halls open Monday through Friday, residents calling licensing desks or utility billing support on Fridays faced wait times 40 percent longer than midweek averages.',
      'Business chambers have urged councilors to limit the permanent rollout to back-office divisions, while labor unions insist that splitting the workforce into four-day and five-day tiers would breed resentment and undermine the retention gains that saved the city $4.8 million in hiring costs.',
    ],
    starterQuestions: [
      'Do the retention savings outweigh Friday service delays?',
      'Can staggered rosters truly work for public-facing roles?',
      'What would a fair compromise look like here?',
    ],
  },
  {
    id: 'modular-hardware-repair-laws',
    title: 'New Modular Hardware Mandates Put Smartphone Makers on the Defensive',
    source: 'Circuit & Law',
    author: 'Kenji Takahashi',
    publishedAt: 'Dec 25, 2026',
    category: 'Technology',
    readTime: '4 min read',
    imageUrl: '/src/assets/images/news_hardware_repair_1798480646017.jpg',
    imageAlt: 'Technician workbench with an open smartphone chassis, modular components, and precision screwdrivers',
    summary:
      'Fresh consumer electronics rules requiring tool-accessible batteries and seven years of replacement parts aim to curb e-waste, forcing manufacturers to rethink ultra-thin sealed designs.',
    paragraphs: [
      'Starting next autumn, flagship smartphones and tablets sold across thirty-two jurisdictions must allow owners or independent repair shops to swap depleted batteries without proprietary heat chambers or software-locked serial pairing. Lawmakers estimate the standard could extend average device lifespans by two full years.',
      'Independent repair coalitions celebrated the mandate as a long-overdue victory for affordability and environmental stewardship. According to consumer advocacy groups, replacing a $35 battery instead of an $850 handset keeps millions of tons of lithium and rare-earth metals out of municipal waste streams.',
      'Hardware engineers at major manufacturers warn that mechanical fasteners and thicker protective cages eat into internal volume currently used for larger camera sensors, vapor cooling chambers, and waterproof gaskets. Several executives argue consumers say they want repairability in surveys yet consistently buy thinner, higher-rated water-resistant phones at retail.',
      'Early prototypes from two challenger brands suggest the trade-off may be narrowing, achieving full IP68 dust-and-water sealing with removable rubberized rear gaskets—leaving the industry to test whether durability can become a mainstream selling point.',
    ],
    starterQuestions: [
      'Is sacrificing a millimeter of thinness worth easy battery swaps?',
      'Why have manufacturers resisted software-unlocked parts?',
      'Will consumers actually keep their phones two years longer?',
    ],
  },
];
