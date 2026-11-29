/** Household and routine choices, and the tailored plan built from them. Pure: no DOM, no network. */
import { hourLabel } from './logic.js';

/**
 * @typedef {{ household: string[], commute: string, cooking: string, heating: string, equipment: string, budget: string }} Lifestyle
 * @typedef {{ id: string, action: string, impact: string }} PlanItem
 * @typedef {{ best: { time: string }, worst: { time: string }, steady: boolean }} Insight
 */

/** Each field: key, label, 'multi' (checkboxes) or 'single' (radio), and [value, label] options. */
export const LIFESTYLE_FIELDS = [
  {
    key: 'household',
    label: 'Who is at home?',
    type: 'multi',
    options: [
      ['children', 'Young children'],
      ['elderly', 'Elderly 60+'],
      ['respiratory', 'Asthma, heart or lung condition'],
      ['pregnancy', 'Pregnancy']
    ]
  },
  {
    key: 'commute',
    label: 'Main commute',
    type: 'single',
    options: [
      ['car', 'Car'],
      ['bike', 'Two-wheeler'],
      ['bus', 'Bus or auto'],
      ['metro', 'Metro or train'],
      ['walk', 'Walk or cycle'],
      ['wfh', 'Work from home']
    ]
  },
  {
    key: 'cooking',
    label: 'Cooking fuel',
    type: 'single',
    options: [
      ['lpg', 'LPG'],
      ['induction', 'Induction'],
      ['chulha', 'Chulha (wood, dung, coal)']
    ]
  },
  {
    key: 'heating',
    label: 'Winter heating',
    type: 'single',
    options: [
      ['none', 'None or blankets'],
      ['electric', 'Electric heater'],
      ['angithi', 'Angithi or bonfire']
    ]
  },
  {
    key: 'equipment',
    label: 'Indoor air equipment',
    type: 'single',
    options: [
      ['none', 'Nothing yet'],
      ['ac', 'AC'],
      ['purifier', 'Air purifier']
    ]
  },
  {
    key: 'budget',
    label: 'Budget for fixes',
    type: 'single',
    options: [
      ['low', 'Under ₹1,500'],
      ['medium', '₹1,500 to ₹10,000'],
      ['high', 'Over ₹10,000']
    ]
  }
];

/** @type {Lifestyle} */
export const DEFAULT_LIFESTYLE = {
  household: [],
  commute: 'bike',
  cooking: 'lpg',
  heating: 'none',
  equipment: 'none',
  budget: 'medium'
};

const WHO_AT_HOME = {
  children: 'children',
  elderly: 'older family members',
  respiratory: 'anyone with asthma or a heart or lung condition',
  pregnancy: 'anyone who is pregnant'
};

/** @param {string} key @returns {Set<string>} */
function allowedValues(key) {
  const field = LIFESTYLE_FIELDS.find((item) => item.key === key);
  return new Set(field ? field.options.map((option) => option[0]) : []);
}

/**
 * Make any input (storage, request body) into a valid Lifestyle. Unknown values fall back to defaults.
 * @param {unknown} value
 * @returns {Lifestyle}
 */
export function sanitizeLifestyle(value) {
  const input = /** @type {Record<string, unknown>} */ (value && typeof value === 'object' ? value : {});
  /** @param {'commute'|'cooking'|'heating'|'equipment'|'budget'} key */
  const pick = (key) => {
    const candidate = input[key];
    return typeof candidate === 'string' && allowedValues(key).has(candidate) ? candidate : DEFAULT_LIFESTYLE[key];
  };
  const members = allowedValues('household');
  const household = Array.isArray(input.household)
    ? [...new Set(input.household.filter((item) => typeof item === 'string' && members.has(item)))]
    : [];
  return {
    household,
    commute: pick('commute'),
    cooking: pick('cooking'),
    heating: pick('heating'),
    equipment: pick('equipment'),
    budget: pick('budget')
  };
}

/** @param {string[]} items */
function joinList(items) {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * A plan for this household, today. Every step carries the reason it helps.
 * @param {{ level: number, insight: Insight|null, lifestyle: Lifestyle }} input level is the category index 0 to 5
 * @returns {PlanItem[]} at most six items, most important first
 */
export function buildPlan({ level, insight, lifestyle }) {
  /** @type {PlanItem[]} */
  const plan = [];
  /** @param {string} id @param {string} action @param {string} impact */
  const add = (id, action, impact) => plan.push({ id, action, impact });
  const useful = insight && !insight.steady ? insight : null;
  const best = useful ? hourLabel(useful.best.time) : null;
  const worst = useful ? hourLabel(useful.worst.time) : null;

  if (level <= 1) {
    add(
      'clear-air',
      'Open the windows and enjoy the outdoors today.',
      'When the air is clean, fresh air dilutes indoor pollutants such as cooking fumes and dust.'
    );
  }

  if (level >= 2 && lifestyle.household.length > 0) {
    const who = joinList(
      lifestyle.household.map((member) => WHO_AT_HOME[/** @type {keyof typeof WHO_AT_HOME} */ (member)])
    );
    add(
      'sensitive',
      worst && best
        ? `Keep ${who} indoors around ${worst}, and plan outings near ${best}.`
        : `Keep ${who} indoors as much as you can and keep outings short.`,
      'These groups feel the effects at lower pollution levels, so cutting their exposure in the worst hours protects them most.'
    );
  }

  if (level >= 2 && best) {
    add(
      'ventilate',
      `Open windows around ${best} and keep them shut the rest of the day.`,
      'That is the cleanest hour of the next 24, so you refresh indoor air with the least pollution you will get.'
    );
  }

  if (level >= 3) {
    switch (lifestyle.commute) {
      case 'bike':
        add(
          'mask',
          'Wear a fitted N95 or FFP2 under your helmet.',
          'A mask that seals filters at least 95% of fine particles. Cloth and surgical masks let most of them through.'
        );
        break;
      case 'walk':
        add(
          'mask',
          'Wear a fitted N95 or FFP2 and pick lanes away from main roads.',
          'A sealed N95 filters fine particles, and exposure drops sharply a few streets away from heavy traffic.'
        );
        break;
      case 'bus':
        add(
          'mask',
          'Wear a fitted N95 or FFP2 at the stop and on board.',
          'Waiting by the road is where you breathe the most exhaust, and a sealed N95 filters most of it.'
        );
        break;
      case 'car':
        add(
          'recirculate',
          'Keep windows up and set the car to recirculate.',
          'Recirculating cabin air stops roadside exhaust from being pulled inside.'
        );
        break;
      case 'metro':
        add(
          'mask',
          'Wear a fitted N95 or FFP2 for the walk to the station.',
          'The walk is the part of a metro trip with the most exposure, and a sealed N95 filters fine particles.'
        );
        break;
      default:
        add(
          'stay-in',
          'Working from home today keeps you out of traffic exhaust.',
          'Roadside air carries the most exhaust, so every trip you skip is exposure you avoid.'
        );
    }
  }

  if (level >= 2 && (lifestyle.commute === 'car' || lifestyle.commute === 'bike')) {
    add(
      'swap',
      'Take the metro or a bus for at least one trip this week.',
      'Each trip not made by car or two-wheeler is exhaust (fine particles and nitrogen oxides) that never reaches the street air.'
    );
  }

  if (level >= 3) {
    if (lifestyle.equipment === 'purifier') {
      add(
        'purifier',
        'Run the purifier in the bedroom with the door shut.',
        'You spend the most hours there, and a closed room lets the filter clean the same air again and again.'
      );
    } else if (lifestyle.equipment === 'ac') {
      add(
        'ac',
        'Use the AC on recirculate with the fresh-air vent shut.',
        'AC alone does not remove smog particles, and recirculate stops it pulling more in.'
      );
    } else if (lifestyle.budget === 'low') {
      add(
        'diy-filter',
        'Build a Corsi-Rosenthal box: a box fan with four MERV-13 filters taped into a cube.',
        'The fan pulls room air through the filters the way a purifier does, at a fraction of the cost.'
      );
    } else {
      add(
        'purifier-buy',
        'Get a true-HEPA purifier with a CADR about two-thirds of the room floor area in sq ft.',
        'CADR is the clean air it delivers per hour, so a unit sized to the room cleans the air several times an hour.'
      );
    }
  }

  if (lifestyle.cooking === 'chulha') {
    add(
      'cooking-source',
      'Move cooking to LPG or induction, and cook with a window open until then.',
      'Smoke from wood, dung or coal is a major source of fine particles indoors. Removing the source works better than filtering it.'
    );
  } else if (level >= 2) {
    add(
      'cooking-vent',
      'Turn on the exhaust or open a window while you cook.',
      'Frying and tadka release fine particles that stay in a closed room.'
    );
  }

  if (lifestyle.heating === 'angithi') {
    add(
      'heating',
      'Never burn coal or charcoal in a closed room. Use blankets or an electric heater.',
      'Burning them indoors releases carbon monoxide, which is dangerous in a closed room.'
    );
  }

  return plan.slice(0, 6);
}
