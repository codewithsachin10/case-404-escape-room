import type { RoomId } from '../../shared/types.js';
import { EXHIBITS } from './exhibits.js';

export interface DebriefSolution {
  solutionFiles: Record<string, string>;
  debriefSummary: string;
}

const stylesStarter = EXHIBITS[0].starterFiles['styles.js'];
const room1Code = EXHIBITS[0].starterFiles['Room1.jsx'];
const room2Starter = EXHIBITS[1].starterFiles['Room2.jsx'];
const room3Starter = EXHIBITS[2].starterFiles['Room3.jsx'];
const room4Starter = EXHIBITS[3].starterFiles['Room4.jsx'];
const room5Code = EXHIBITS[4].starterFiles['Room5.jsx'];

export const DEBRIEF_SOLUTIONS: Record<RoomId, DebriefSolution> = {
  1: {
    solutionFiles: {
      'Room1.jsx': room1Code,
      'styles.js': stylesStarter.replace(
        `  enterButton: {\n    backgroundColor: '#141923',\n    paddingVertical: 14,\n    paddingHorizontal: 18,\n    borderRadius: 10,\n    marginTop: 420,\n    alignItems: 'center',\n  },\n  enterButtonText: {\n    color: '#141923',`,
        `  enterButton: {\n    backgroundColor: '#F59E0B',\n    paddingVertical: 14,\n    paddingHorizontal: 18,\n    borderRadius: 10,\n    marginTop: 16,\n    alignItems: 'center',\n  },\n  enterButtonText: {\n    color: '#0B0E14',`
      ),
    },
    debriefSummary:
      'In styles.js, enterButton and enterButtonText both used #141923 (identical to card backgroundColor) plus marginTop: 420 pushing the button off-screen. Restoring high-contrast colors (#F59E0B / #0B0E14) and marginTop: 16 makes it visible and clickable.',
  },
  2: {
    solutionFiles: {
      'Room2.jsx': room2Starter.replace(
        'onPress={() => unlokSecurityDoor()}',
        'onPress={() => unlockSecurityDoor()}'
      ),
    },
    debriefSummary:
      'Room2.jsx defined `unlockSecurityDoor`, but TouchableOpacity called `unlokSecurityDoor()` (missing the letter "c"), throwing a ReferenceError on press.',
  },
  3: {
    solutionFiles: {
      'Room3.jsx': room3Starter.replace(
        'if (pin === 4829) {',
        'if (Number(pin) === 4829) {'
      ),
    },
    debriefSummary:
      'TextInput always passes a string ("4829") to state, while `if (pin === 4829)` checked strict equality against the number 4829. Converting with `Number(pin) === 4829` or comparing to `"4829"` resolves the type mismatch.',
  },
  4: {
    solutionFiles: {
      'Room4.jsx': room4Starter.replace(
        "navigateTo('Romm5');",
        "navigateTo('Room5');"
      ),
    },
    debriefSummary:
      "Room4.jsx called `navigateTo('Romm5')` instead of `'Room5'`. Reading the `NavigationError` stack trace in the Forensic Console immediately reveals both the typo and the registered route names.",
  },
  5: {
    solutionFiles: {
      'Room5.jsx': room5Code,
      'caseData.js': `// caseData.js — Final Deployment Manifest
// Suspect M. Vance tampered with the asset path & deploy key!

const caseData = {
  caseId: 'CASE-404',
  suspect: 'M. Vance (Rogue Intern)',
  festName: 'IEEE Campus Tech Fest 2026',
  badgeImage: '/badge-cleared.svg',
  deployKey: 'IEEE{DEBUG_CASE_404}',
  notes: 'Restore valid badgeImage (/badge-cleared.svg) and uncomment deployKey.',
};`,
    },
    debriefSummary:
      'In caseData.js, `badgeImage` pointed to a non-existent `/assets/corrupted_missing_404.png` and `deployKey` was commented out with `//`. Restoring `/badge-cleared.svg` and uncommenting `deployKey` unlocks the final Victory Deploy.',
  },
};
