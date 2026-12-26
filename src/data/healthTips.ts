/**
 * Comprehensive library of predefined eye-health, posture, hydration, breathing,
 * and micro-stretch tips displayed during 20-20-20 breaks.
 */

export type TipCategory =
  | "Eye Care"
  | "Posture"
  | "Hydration"
  | "Breathing"
  | "Stretch";

export interface HealthTip {
  id: string;
  category: TipCategory;
  title: string;
  tip: string;
  accent: string;
}

export const HEALTH_TIPS: HealthTip[] = [
  // Eye Care
  {
    id: "eye-20-20-20",
    category: "Eye Care",
    title: "20-20-20 Distant Focus",
    tip: "Look at something 20 feet away and let your focus soften until the timer ends.",
    accent: "#38bdf8",
  },
  {
    id: "eye-blink-reset",
    category: "Eye Care",
    title: "Slow Blinking Reset",
    tip: "Close your eyes gently for 2 seconds, then open and blink slowly 5 times to re-hydrate.",
    accent: "#38bdf8",
  },
  {
    id: "eye-palming",
    category: "Eye Care",
    title: "Palming Relaxation",
    tip: "Rub your palms together until warm, then cup them lightly over your closed eyes.",
    accent: "#38bdf8",
  },
  {
    id: "eye-figure-8",
    category: "Eye Care",
    title: "Figure-8 Eye Track",
    tip: "Trace a slow, wide figure-8 in the air with your eyes to release muscle tension.",
    accent: "#38bdf8",
  },
  {
    id: "eye-near-far",
    category: "Eye Care",
    title: "Near-to-Far Focus",
    tip: "Hold a thumb 10 inches away for 3 seconds, then switch focus to a distant wall.",
    accent: "#38bdf8",
  },
  {
    id: "eye-glare-check",
    category: "Eye Care",
    title: "Check Screen Glare",
    tip: "Notice if any lamp or window reflects on your screen and angle your display slightly.",
    accent: "#38bdf8",
  },

  // Posture
  {
    id: "posture-shoulders",
    category: "Posture",
    title: "Drop Your Shoulders",
    tip: "Unclench your jaw, drop your shoulders away from your ears, and sit back into your chair.",
    accent: "#a78bfa",
  },
  {
    id: "posture-distance",
    category: "Posture",
    title: "Arm's-Length Rule",
    tip: "Sit about an arm's length (20–28 in) from your monitor with the top edge near eye level.",
    accent: "#a78bfa",
  },
  {
    id: "posture-feet",
    category: "Posture",
    title: "Plant Both Feet",
    tip: "Uncross your legs and rest both feet flat on the floor for healthier circulation.",
    accent: "#a78bfa",
  },

  // Hydration
  {
    id: "hydration-sip",
    category: "Hydration",
    title: "Take a Sip of Water",
    tip: "Staying hydrated keeps your tear film healthy and reduces dry, gritty eyes.",
    accent: "#22d3ee",
  },
  {
    id: "hydration-refill",
    category: "Hydration",
    title: "Refill Your Bottle",
    tip: "If your glass is empty, stand up briefly and refill it on your next pause.",
    accent: "#22d3ee",
  },

  // Breathing
  {
    id: "breath-box",
    category: "Breathing",
    title: "4-4-4 Calm Breath",
    tip: "Inhale slowly for 4 seconds, hold for 4 seconds, and exhale softly for 4 seconds.",
    accent: "#34d399",
  },
  {
    id: "breath-sigh",
    category: "Breathing",
    title: "Double Inhale Sigh",
    tip: "Take two quick inhales through your nose, then one long, slow exhale through your mouth.",
    accent: "#34d399",
  },

  // Stretch
  {
    id: "stretch-neck",
    category: "Stretch",
    title: "Gentle Neck Tilt",
    tip: "Slowly tilt your right ear toward your right shoulder for 5 seconds, then switch sides.",
    accent: "#fbbf24",
  },
  {
    id: "stretch-wrists",
    category: "Stretch",
    title: "Wrist & Finger Circles",
    tip: "Roll both wrists gently in each direction and spread your fingers wide to release stiffness.",
    accent: "#fbbf24",
  },
  {
    id: "stretch-chest",
    category: "Stretch",
    title: "Open Chest Stretch",
    tip: "Clasp your hands behind your back and gently lift your chest for a few seconds.",
    accent: "#fbbf24",
  },
];
