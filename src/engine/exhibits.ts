import type { RoomId } from '../../shared/types.js';

export interface ExhibitHint {
  tier: 0 | 1 | 2;
  cost: number;
  title: string;
  content: string;
  targetFile?: string;
  targetLine?: number;
}

export interface ExhibitInterrogation {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExhibitDefinition {
  id: RoomId;
  label: 'A' | 'B' | 'C' | 'D' | 'E';
  letter: 'D' | 'E' | 'B' | 'U' | 'G';
  codeName: string;
  title: string;
  category: string;
  conceptLearned: string;
  briefing: string;
  entryFile: string;
  bugFile: string;
  clueTitle: string;
  clueDetail: string;
  starterFiles: Record<string, string>;
  interrogation: ExhibitInterrogation;
  hints: [ExhibitHint, ExhibitHint, ExhibitHint];
}

export const SHARED_STYLES_STARTER = `// styles.js — Sabotaged UI Stylesheet
// Inspect enterButton & enterButtonText carefully!

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141923',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#273145',
  },
  badge: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 21,
    fontWeight: '700',
    marginBottom: 10,
  },
  story: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  enterButton: {
    backgroundColor: '#141923',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    marginTop: 420,
    alignItems: 'center',
  },
  enterButtonText: {
    color: '#141923',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 1,
  },
  button: {
    backgroundColor: '#F59E0B',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    marginTop: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#0B0E14',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 1,
  },
  input: {
    backgroundColor: '#0B0E14',
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    letterSpacing: 3,
    marginBottom: 8,
  },
  errorBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
  },
  clueBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  clueText: {
    color: '#6EE7B7',
    fontSize: 12,
    lineHeight: 18,
  },
});`;

export const CASE_DATA_STARTER = `// caseData.js — Final Deployment Manifest
// Suspect M. Vance tampered with the asset path & deploy key!

const caseData = {
  caseId: 'CASE-404',
  suspect: 'M. Vance (Rogue Intern)',
  festName: 'IEEE Campus Tech Fest 2026',
  badgeImage: '/assets/corrupted_missing_404.png',
  // deployKey: 'IEEE{DEBUG_CASE_404}',
  notes: 'Restore valid badgeImage (/badge-cleared.svg) and uncomment deployKey.',
};`;

const ROOM1_CODE = `// Room1.jsx — Exhibit A: The Invisible Evidence
function Room1() {
  const [status, setStatus] = useState('');

  const handleEnterScene = () => {
    const btn = styles.enterButton || {};
    const txt = styles.enterButtonText || {};
    const bg = String(btn.backgroundColor || '').toLowerCase();
    const fg = String(txt.color || '').toLowerCase();
    const topMargin = Number(btn.marginTop || 0);

    if (bg === '#141923' || fg === '#141923' || bg === fg || topMargin > 120) {
      setStatus('Button is still camouflaged or pushed off-screen! Fix styles.js first.');
      onLog('WARN: enterButton failed visibility check in styles.js');
      return;
    }

    onLog('Exhibit A cleared! Secret Letter "D" recovered.');
    onRoomSolved(1);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.badge}>EXHIBIT A OF E · UI / STYLING</Text>
      <Text style={styles.title}>The Invisible Evidence</Text>
      <Text style={styles.story}>
        The rogue intern camouflaged the entry button on the splash screen.
        Inspect styles.js to make "ENTER CRIME SCENE" visible and properly
        positioned inside the viewport, then tap it to enter.
      </Text>

      <TouchableOpacity style={styles.enterButton} onPress={handleEnterScene}>
        <Text style={styles.enterButtonText}>ENTER CRIME SCENE</Text>
      </TouchableOpacity>

      {status ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{status}</Text>
        </View>
      ) : null}
    </View>
  );
}`;

const ROOM2_STARTER = `// Room2.jsx — Exhibit B: The Dead Wire
function Room2() {
  const [vaultMsg, setVaultMsg] = useState('');

  const unlockSecurityDoor = () => {
    onLog('Security vault unlocked! Letter "E" & PIN 4829 recovered.');
    setVaultMsg('VAULT OPENED! Torn sticky note found: PIN = 4829');
    onRoomSolved(2);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.badge}>EXHIBIT B OF E · EVENT HANDLING</Text>
      <Text style={styles.title}>The Dead Wire</Text>
      <Text style={styles.story}>
        You are inside the app shell. Now unlock the security vault to reach
        the admin panel. Right now, tapping the button does not trigger the
        unlock sequence—check the handler wiring!
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => unlokSecurityDoor()}
      >
        <Text style={styles.buttonText}>UNLOCK SECURITY DOOR</Text>
      </TouchableOpacity>

      {vaultMsg ? (
        <View style={styles.clueBox}>
          <Text style={styles.clueText}>{vaultMsg}</Text>
        </View>
      ) : null}
    </View>
  );
}`;

const ROOM3_STARTER = `// Room3.jsx — Exhibit C: The Rigged Lock
function Room3() {
  const [pin, setPin] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const checkPin = () => {
    setAttempts(attempts + 1);
    if (pin === 4829) {
      onLog('Admin PIN verified! Letter "B" & audit trail recovered.');
      onRoomSolved(3);
    } else {
      onLog('ACCESS DENIED: typeof pin is "' + typeof pin + '" (value: "' + pin + '")');
      setErrorMsg('ACCESS DENIED (Attempt #' + (attempts + 1) + ') — Wrong PIN or type mismatch!');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.badge}>EXHIBIT C OF E · BASIC LOGIC</Text>
      <Text style={styles.title}>The Rigged Lock</Text>
      <Text style={styles.story}>
        The admin panel requires the 4-digit fest PIN recovered from Exhibit B
        (4829). Enter it below—if it still rejects the right number, inspect
        the comparison logic in Room3.jsx.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Enter 4-digit PIN..."
        placeholderTextColor="#64748B"
        keyboardType="numeric"
        value={pin}
        onChangeText={setPin}
      />

      <TouchableOpacity style={styles.button} onPress={checkPin}>
        <Text style={styles.buttonText}>VERIFY PIN</Text>
      </TouchableOpacity>

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}
    </View>
  );
}`;

const ROOM4_STARTER = `// Room4.jsx — Exhibit D: The Tampered Trail
function Room4() {
  const traceNextLocation = () => {
    onLog('Dispatching route transition...');
    navigateTo('Romm5');
    onRoomSolved(4);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.badge}>EXHIBIT D OF E · NAVIGATION</Text>
      <Text style={styles.title}>The Tampered Trail</Text>
      <Text style={styles.story}>
        The admin audit log points to the Final Deployment Server, but tapping
        "TRACE NEXT LOCATION" crashes the navigator. Read the Forensic Console
        stack trace below and repair the broken screen route.
      </Text>

      <TouchableOpacity style={styles.button} onPress={traceNextLocation}>
        <Text style={styles.buttonText}>TRACE NEXT LOCATION</Text>
      </TouchableOpacity>
    </View>
  );
}`;

const ROOM5_CODE = `// Room5.jsx — Exhibit E: The Redacted Dossier
function Room5() {
  const [deployError, setDeployError] = useState('');

  const handleDeploy = () => {
    const validBadge = caseData.badgeImage === '/badge-cleared.svg';
    const validKey = caseData.deployKey === 'IEEE{DEBUG_CASE_404}';

    if (!validBadge || !validKey) {
      const missing = [];
      if (!validBadge) missing.push('badgeImage asset is broken (404)');
      if (!validKey) missing.push('deployKey is missing/commented out');
      const msg = 'DEPLOY BLOCKED: ' + missing.join(' & ');
      onLog('ERROR: ' + msg);
      setDeployError(msg);
      return;
    }

    onLog('VICTORY FLAG VERIFIED: ' + caseData.deployKey);
    onRoomSolved(5, caseData.deployKey);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.badge}>EXHIBIT E OF E · DATA / ASSETS</Text>
      <Text style={styles.title}>The Redacted Dossier</Text>
      <Text style={styles.story}>
        You reached the Final Deployment Server! Repair caseData.js so the IEEE
        Clearance Seal loads (/badge-cleared.svg) and the Victory Flag deployKey
        is restored.
      </Text>

      <View style={{ alignItems: 'center', marginBottom: 14 }}>
        <Image
          source={{ uri: caseData.badgeImage }}
          style={{ width: 112, height: 112, borderRadius: 14 }}
        />
      </View>

      <View style={styles.clueBox}>
        <Text style={styles.clueText}>
          DEPLOY KEY: {caseData.deployKey ? caseData.deployKey : 'REDACTED / MISSING'}
        </Text>
      </View>

      <TouchableOpacity style={styles.button} onPress={handleDeploy}>
        <Text style={styles.buttonText}>DEPLOY & CLOSE CASE</Text>
      </TouchableOpacity>

      {deployError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{deployError}</Text>
        </View>
      ) : null}
    </View>
  );
}`;

export const EXHIBITS: ExhibitDefinition[] = [
  {
    id: 1,
    label: 'A',
    letter: 'D',
    codeName: 'EXHIBIT A',
    title: 'The Invisible Evidence',
    category: 'UI / Styling',
    conceptLearned: 'Layout, colors, and styling properties',
    briefing:
      'The rogue intern hid the splash screen entry button by matching its text and background to the dark card and pushing it off-screen.',
    entryFile: 'Room1.jsx',
    bugFile: 'styles.js',
    clueTitle: 'Commit #88a4f Timestamp',
    clueDetail:
      'Suspect M. Vance pushed sabotaged commit #88a4f at 22:04 IST before wiping their badge.',
    starterFiles: {
      'Room1.jsx': ROOM1_CODE,
      'styles.js': SHARED_STYLES_STARTER,
    },
    interrogation: {
      question: 'Why was the "ENTER CRIME SCENE" button missing before your fix?',
      options: [
        'Its colors matched the #141923 card background and marginTop: 420 pushed it off-screen',
        'The TouchableOpacity component was missing an onPress function',
        'styles.js had a syntax error preventing the screen from compiling',
      ],
      correctIndex: 0,
      explanation: 'Matching #141923 text/background camouflaged the button while marginTop: 420 pushed it below the viewport.',
    },
    hints: [
      {
        tier: 0,
        cost: 0,
        title: 'Forensics (Free)',
        targetFile: 'styles.js',
        content:
          'Open the `styles.js` file tab. The Room 1 layout and button styles live there.',
      },
      {
        tier: 1,
        cost: 1,
        title: 'Witness (1 Token)',
        targetFile: 'styles.js',
        content:
          'The button is invisible for two reasons: its `backgroundColor` and `color` match the `#141923` card background, and an excessive `marginTop: 420` shoves it far below the screen.',
      },
      {
        tier: 2,
        cost: 2,
        title: 'Tip-off (2 Tokens)',
        targetFile: 'styles.js',
        targetLine: 32,
        content:
          'Around lines 32–40 in `styles.js`: change `enterButton.backgroundColor` to `#F59E0B`, set `marginTop` to `16`, and change `enterButtonText.color` to `#0B0E14`.',
      },
    ],
  },
  {
    id: 2,
    label: 'B',
    letter: 'E',
    codeName: 'EXHIBIT B',
    title: 'The Dead Wire',
    category: 'Event Handling',
    conceptLearned: 'Connecting UI elements to functions',
    briefing:
      'Tapping "UNLOCK SECURITY DOOR" does nothing because the event handler name is misspelled.',
    entryFile: 'Room2.jsx',
    bugFile: 'Room2.jsx',
    clueTitle: 'Torn Sticky Note (Vault PIN)',
    clueDetail: 'Recovered under the security console: 4-digit Fest Admin PIN is 4829.',
    starterFiles: {
      'Room2.jsx': ROOM2_STARTER,
    },
    interrogation: {
      question: 'Why did tapping "UNLOCK SECURITY DOOR" fail originally?',
      options: [
        'The security door button had display: none in styles.js',
        'onPress called misspelled unlokSecurityDoor() instead of unlockSecurityDoor()',
        'useState was missing an initial boolean value',
      ],
      correctIndex: 1,
      explanation: 'Misspelling the function name in onPress threw a ReferenceError because unlokSecurityDoor was not defined.',
    },
    hints: [
      {
        tier: 0,
        cost: 0,
        title: 'Forensics (Free)',
        targetFile: 'Room2.jsx',
        content: 'Inspect `Room2.jsx` and check the Forensic Console after tapping the button.',
      },
      {
        tier: 1,
        cost: 1,
        title: 'Witness (1 Token)',
        targetFile: 'Room2.jsx',
        content:
          'When you tap the button, React tries to call a function via `onPress`, but the function name in `onPress` does not match the function declared at the top of `Room2`.',
      },
      {
        tier: 2,
        cost: 2,
        title: 'Tip-off (2 Tokens)',
        targetFile: 'Room2.jsx',
        targetLine: 23,
        content:
          'On line 23 of `Room2.jsx`, fix the typo `unlokSecurityDoor()` to `unlockSecurityDoor()`.',
      },
    ],
  },
  {
    id: 3,
    label: 'C',
    letter: 'B',
    codeName: 'EXHIBIT C',
    title: 'The Rigged Lock',
    category: 'Basic Logic',
    conceptLearned: 'Conditionals, state, and data types',
    briefing:
      'Entering the recovered PIN 4829 still triggers ACCESS DENIED. Check how TextInput stores values vs how checkPin compares them.',
    entryFile: 'Room3.jsx',
    bugFile: 'Room3.jsx',
    clueTitle: 'Admin Audit Trail',
    clueDetail: 'PIN accepted. Audit log points to the Route Controller guarding Room 5.',
    starterFiles: {
      'Room3.jsx': ROOM3_STARTER,
    },
    interrogation: {
      question: 'Why did typing 4829 fail the original `if (pin === 4829)` check?',
      options: [
        'TextInput stores input as a string ("4829"), whereas === checks strict type equality against number 4829',
        '4829 was the wrong PIN from Exhibit B',
        'React state updates only work with uppercase strings',
      ],
      correctIndex: 0,
      explanation: 'Strict equality (===) returns false when comparing string "4829" to number 4829.',
    },
    hints: [
      {
        tier: 0,
        cost: 0,
        title: 'Forensics (Free)',
        targetFile: 'Room3.jsx',
        content: 'The conditional check is inside `Room3.jsx` inside the `checkPin` function.',
      },
      {
        tier: 1,
        cost: 1,
        title: 'Witness (1 Token)',
        targetFile: 'Room3.jsx',
        content:
          '`TextInput` always stores user input as a `string` ("4829"), whereas `===` checks both value and data type—so `"4829" === 4829` evaluates to `false`.',
      },
      {
        tier: 2,
        cost: 2,
        title: 'Tip-off (2 Tokens)',
        targetFile: 'Room3.jsx',
        targetLine: 9,
        content:
          "On line 9 of `Room3.jsx`, change `if (pin === 4829)` to `if (Number(pin) === 4829)` (or `if (pin === '4829')`), then enter `4829` and tap VERIFY PIN.",
      },
    ],
  },
  {
    id: 4,
    label: 'D',
    letter: 'U',
    codeName: 'EXHIBIT D',
    title: 'The Tampered Trail',
    category: 'Navigation',
    conceptLearned: 'App routing and reading stack traces',
    briefing:
      'Tapping "TRACE NEXT LOCATION" crashes the app. Read the Forensic Console stack trace to identify the misspelled destination screen.',
    entryFile: 'Room4.jsx',
    bugFile: 'Room4.jsx',
    clueTitle: 'Deployment Server Link',
    clueDetail: 'Route repaired! Entered Final Deployment Server (Exhibit E).',
    starterFiles: {
      'Room4.jsx': ROOM4_STARTER,
    },
    interrogation: {
      question: 'How did the Forensic Console help you locate the bug in Exhibit D?',
      options: [
        'It showed a NavigationError stack trace listing the typo "Romm5" and the valid routes',
        'It automatically fixed the route name after 3 clicks',
        'It showed a missing CSS padding warning in styles.js',
      ],
      correctIndex: 0,
      explanation: 'The NavigationError stack trace directly reported `"Romm5"` is not registered and listed `["Room1".."Room5"]`.',
    },
    hints: [
      {
        tier: 0,
        cost: 0,
        title: 'Forensics (Free)',
        targetFile: 'Room4.jsx',
        content: 'Check `Room4.jsx` and tap the button once to capture the stack trace in the Forensic Console.',
      },
      {
        tier: 1,
        cost: 1,
        title: 'Witness (1 Token)',
        targetFile: 'Room4.jsx',
        content:
          'Look at the `NavigationError` in the Forensic Console: it lists all registered screen names (`Room1` through `Room5`). The string passed to `navigateTo(...)` has a typo.',
      },
      {
        tier: 2,
        cost: 2,
        title: 'Tip-off (2 Tokens)',
        targetFile: 'Room4.jsx',
        targetLine: 5,
        content:
          "On line 5 of `Room4.jsx`, change `navigateTo('Romm5');` to `navigateTo('Room5');`.",
      },
    ],
  },
  {
    id: 5,
    label: 'E',
    letter: 'G',
    codeName: 'EXHIBIT E',
    title: 'The Redacted Dossier',
    category: 'Data / Assets',
    conceptLearned: 'Working with JSON/object keys and asset paths',
    briefing:
      'The final Deploy screen shows a 404 broken seal image and a redacted deploy key. Restore the manifest in caseData.js to close the case!',
    entryFile: 'Room5.jsx',
    bugFile: 'caseData.js',
    clueTitle: 'Final Secret Code: DEBUG',
    clueDetail: 'IEEE{DEBUG_CASE_404} — Secret code D-E-B-U-G complete!',
    starterFiles: {
      'Room5.jsx': ROOM5_CODE,
      'caseData.js': CASE_DATA_STARTER,
    },
    interrogation: {
      question: 'Which two tampered values in caseData.js blocked the final deployment?',
      options: [
        'caseId was lowercase and festName had a typo',
        'badgeImage pointed to a 404 PNG and deployKey was commented out with //',
        'Room5.jsx was missing a View wrapper',
      ],
      correctIndex: 1,
      explanation: 'Restoring `/badge-cleared.svg` and uncommenting `deployKey` enabled the clearance seal and Victory Flag.',
    },
    hints: [
      {
        tier: 0,
        cost: 0,
        title: 'Forensics (Free)',
        targetFile: 'caseData.js',
        content: 'Open the `caseData.js` tab—the broken asset path and redacted key are both in that object.',
      },
      {
        tier: 1,
        cost: 1,
        title: 'Witness (1 Token)',
        targetFile: 'caseData.js',
        content:
          'Two things block deployment: `badgeImage` points to a dead 404 PNG instead of `/badge-cleared.svg`, and the `deployKey` property is commented out with `//`.',
      },
      {
        tier: 2,
        cost: 2,
        title: 'Tip-off (2 Tokens)',
        targetFile: 'caseData.js',
        targetLine: 9,
        content:
          "In `caseData.js` lines 8–9: set `badgeImage: '/badge-cleared.svg',` and remove the `//` before `deployKey: 'IEEE{DEBUG_CASE_404}',`, then click DEPLOY & CLOSE CASE.",
      },
    ],
  },
];

export function getExhibitById(id: number): ExhibitDefinition {
  return EXHIBITS.find((e) => e.id === id) ?? EXHIBITS[0];
}
