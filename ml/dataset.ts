import type {
  AiToolClass,
  RegionOcrInput,
  VisualFeatureVector,
} from '../shared/proctorFeatures.js';

export interface TrainingSample {
  regions: RegionOcrInput;
  visual: VisualFeatureVector;
  label: AiToolClass;
}

const VIS_CASE404: VisualFeatureVector = {
  darkMode: 0.92,
  leftSidebarContrast: 0.14,
  rightSidebarContrast: 0.12,
  bottomComposerContrast: 0.1,
  topTabBarContrast: 0.3,
  splitScreenSeam: 0.08,
  chatBubbleRhythm: 0.08,
  codeBlockCardRatio: 0.25,
  chatgptTeal: 0.02,
  geminiVioletBlue: 0.05,
  claudeWarm: 0.02,
  perplexityCyan: 0.03,
  deepseekBlue: 0.04,
  cursorPurple: 0.02,
  case404Amber: 0.78,
  textEdgeDensity: 0.65,
};

const VIS_DOCS_LIGHT: VisualFeatureVector = {
  darkMode: 0.08,
  leftSidebarContrast: 0.25,
  rightSidebarContrast: 0.18,
  bottomComposerContrast: 0.05,
  topTabBarContrast: 0.35,
  splitScreenSeam: 0.05,
  chatBubbleRhythm: 0.05,
  codeBlockCardRatio: 0.35,
  chatgptTeal: 0.01,
  geminiVioletBlue: 0.06,
  claudeWarm: 0.02,
  perplexityCyan: 0.03,
  deepseekBlue: 0.05,
  cursorPurple: 0.02,
  case404Amber: 0.04,
  textEdgeDensity: 0.58,
};

const VIS_CHATGPT_DARK: VisualFeatureVector = {
  darkMode: 0.9,
  leftSidebarContrast: 0.85,
  rightSidebarContrast: 0.14,
  bottomComposerContrast: 0.84,
  topTabBarContrast: 0.45,
  splitScreenSeam: 0.1,
  chatBubbleRhythm: 0.82,
  codeBlockCardRatio: 0.72,
  chatgptTeal: 0.7,
  geminiVioletBlue: 0.04,
  claudeWarm: 0.01,
  perplexityCyan: 0.05,
  deepseekBlue: 0.03,
  cursorPurple: 0.04,
  case404Amber: 0.02,
  textEdgeDensity: 0.45,
};

const VIS_CHATGPT_LIGHT: VisualFeatureVector = {
  ...VIS_CHATGPT_DARK,
  darkMode: 0.12,
  leftSidebarContrast: 0.78,
  bottomComposerContrast: 0.8,
  chatgptTeal: 0.64,
};

const VIS_GEMINI: VisualFeatureVector = {
  darkMode: 0.76,
  leftSidebarContrast: 0.74,
  rightSidebarContrast: 0.12,
  bottomComposerContrast: 0.86,
  topTabBarContrast: 0.46,
  splitScreenSeam: 0.1,
  chatBubbleRhythm: 0.78,
  codeBlockCardRatio: 0.65,
  chatgptTeal: 0.03,
  geminiVioletBlue: 0.78,
  claudeWarm: 0.02,
  perplexityCyan: 0.1,
  deepseekBlue: 0.25,
  cursorPurple: 0.22,
  case404Amber: 0.02,
  textEdgeDensity: 0.42,
};

const VIS_CLAUDE: VisualFeatureVector = {
  darkMode: 0.48,
  leftSidebarContrast: 0.7,
  rightSidebarContrast: 0.55,
  bottomComposerContrast: 0.8,
  topTabBarContrast: 0.42,
  splitScreenSeam: 0.25,
  chatBubbleRhythm: 0.76,
  codeBlockCardRatio: 0.68,
  chatgptTeal: 0.02,
  geminiVioletBlue: 0.02,
  claudeWarm: 0.76,
  perplexityCyan: 0.02,
  deepseekBlue: 0.02,
  cursorPurple: 0.03,
  case404Amber: 0.12,
  textEdgeDensity: 0.46,
};

const VIS_COPILOT: VisualFeatureVector = {
  darkMode: 0.65,
  leftSidebarContrast: 0.52,
  rightSidebarContrast: 0.78,
  bottomComposerContrast: 0.75,
  topTabBarContrast: 0.46,
  splitScreenSeam: 0.3,
  chatBubbleRhythm: 0.7,
  codeBlockCardRatio: 0.58,
  chatgptTeal: 0.18,
  geminiVioletBlue: 0.3,
  claudeWarm: 0.02,
  perplexityCyan: 0.24,
  deepseekBlue: 0.22,
  cursorPurple: 0.1,
  case404Amber: 0.03,
  textEdgeDensity: 0.55,
};

const VIS_PERPLEXITY: VisualFeatureVector = {
  darkMode: 0.88,
  leftSidebarContrast: 0.76,
  rightSidebarContrast: 0.22,
  bottomComposerContrast: 0.78,
  topTabBarContrast: 0.45,
  splitScreenSeam: 0.12,
  chatBubbleRhythm: 0.68,
  codeBlockCardRatio: 0.52,
  chatgptTeal: 0.12,
  geminiVioletBlue: 0.05,
  claudeWarm: 0.01,
  perplexityCyan: 0.78,
  deepseekBlue: 0.14,
  cursorPurple: 0.03,
  case404Amber: 0.02,
  textEdgeDensity: 0.52,
};

const VIS_DEEPSEEK: VisualFeatureVector = {
  darkMode: 0.6,
  leftSidebarContrast: 0.74,
  rightSidebarContrast: 0.14,
  bottomComposerContrast: 0.82,
  topTabBarContrast: 0.44,
  splitScreenSeam: 0.1,
  chatBubbleRhythm: 0.76,
  codeBlockCardRatio: 0.66,
  chatgptTeal: 0.04,
  geminiVioletBlue: 0.15,
  claudeWarm: 0.01,
  perplexityCyan: 0.12,
  deepseekBlue: 0.8,
  cursorPurple: 0.04,
  case404Amber: 0.01,
  textEdgeDensity: 0.48,
};

const VIS_GROK: VisualFeatureVector = {
  darkMode: 0.94,
  leftSidebarContrast: 0.72,
  rightSidebarContrast: 0.18,
  bottomComposerContrast: 0.8,
  topTabBarContrast: 0.42,
  splitScreenSeam: 0.12,
  chatBubbleRhythm: 0.74,
  codeBlockCardRatio: 0.58,
  chatgptTeal: 0.04,
  geminiVioletBlue: 0.08,
  claudeWarm: 0.03,
  perplexityCyan: 0.08,
  deepseekBlue: 0.1,
  cursorPurple: 0.08,
  case404Amber: 0.03,
  textEdgeDensity: 0.44,
};

const VIS_AI_OVERVIEW: VisualFeatureVector = {
  darkMode: 0.15,
  leftSidebarContrast: 0.15,
  rightSidebarContrast: 0.12,
  bottomComposerContrast: 0.14,
  topTabBarContrast: 0.48,
  splitScreenSeam: 0.08,
  chatBubbleRhythm: 0.35,
  codeBlockCardRatio: 0.45,
  chatgptTeal: 0.08,
  geminiVioletBlue: 0.6,
  claudeWarm: 0.02,
  perplexityCyan: 0.18,
  deepseekBlue: 0.16,
  cursorPurple: 0.18,
  case404Amber: 0.02,
  textEdgeDensity: 0.6,
};

const VIS_AI_IDE: VisualFeatureVector = {
  darkMode: 0.91,
  leftSidebarContrast: 0.78,
  rightSidebarContrast: 0.84,
  bottomComposerContrast: 0.72,
  topTabBarContrast: 0.52,
  splitScreenSeam: 0.42,
  chatBubbleRhythm: 0.58,
  codeBlockCardRatio: 0.8,
  chatgptTeal: 0.12,
  geminiVioletBlue: 0.25,
  claudeWarm: 0.05,
  perplexityCyan: 0.1,
  deepseekBlue: 0.15,
  cursorPurple: 0.76,
  case404Amber: 0.04,
  textEdgeDensity: 0.72,
};

const VIS_AI_EXTENSION: VisualFeatureVector = {
  darkMode: 0.88,
  leftSidebarContrast: 0.2,
  rightSidebarContrast: 0.88,
  bottomComposerContrast: 0.5,
  topTabBarContrast: 0.44,
  splitScreenSeam: 0.52,
  chatBubbleRhythm: 0.62,
  codeBlockCardRatio: 0.42,
  chatgptTeal: 0.22,
  geminiVioletBlue: 0.3,
  claudeWarm: 0.06,
  perplexityCyan: 0.2,
  deepseekBlue: 0.12,
  cursorPurple: 0.54,
  case404Amber: 0.58,
  textEdgeDensity: 0.62,
};

const VIS_SPLIT_CASE_AI: VisualFeatureVector = {
  darkMode: 0.88,
  leftSidebarContrast: 0.55,
  rightSidebarContrast: 0.6,
  bottomComposerContrast: 0.68,
  topTabBarContrast: 0.52,
  splitScreenSeam: 0.88,
  chatBubbleRhythm: 0.54,
  codeBlockCardRatio: 0.58,
  chatgptTeal: 0.36,
  geminiVioletBlue: 0.32,
  claudeWarm: 0.2,
  perplexityCyan: 0.2,
  deepseekBlue: 0.15,
  cursorPurple: 0.18,
  case404Amber: 0.38,
  textEdgeDensity: 0.62,
};

function addItems(
  out: TrainingSample[],
  label: AiToolClass,
  visual: VisualFeatureVector,
  items: Array<[string, string, string]> // [urlBarText, composerText, bodyText]
) {
  for (const [urlBarText, composerText, bodyText] of items) {
    out.push({
      label,
      visual,
      regions: { urlBarText, composerText, bodyText },
    });
  }
}

function injectRealisticOcrNoise(text: string, variant: number): string {
  if (!text) return '';
  if (variant === 0) {
    return text
      .replace(/chatgpt/gi, 'Chat6PT')
      .replace(/gemini/gi, 'qemini')
      .replace(/claude/gi, 'claudc')
      .replace(/perplexity/gi, 'perplcxity')
      .replace(/deepseek/gi, 'dccpseek')
      .replace(/o/g, (m, idx) => (idx % 9 === 0 ? '0' : m));
  }
  return text
    .replace(/\./g, ' ')
    .replace(/l/g, (m, idx) => (idx % 7 === 0 ? '1' : m))
    .replace(/s/gi, (m, idx) => (idx % 8 === 0 ? '5' : m));
}

export function buildTrainingDataset(): TrainingSample[] {
  const base: TrainingSample[] = [];

  // ==========================================================================
  // 1. CLEAN SAMPLES (~95 base + augmentations -> ~150 total Clean examples)
  // Includes hard negatives: Case #404 Rules naming AI tools, Clue Lab hints, SO fixes!
  // ==========================================================================
  addItems(base, 'Clean', VIS_CASE404, [
    ['localhost:4000/play CASE #404 Workbench', '', 'CASE #404 THE ROGUE INTERN Exhibit A The Invisible Evidence Forensics Clue Lab Phone Simulator Screen.tsx View flex 1'],
    ['case404.ieee.org/play Exhibit B', '', 'Exhibit B The Dead Wire TouchableOpacity onPress handleRegister Campus Fest App styles.js Forensic Console'],
    ['localhost:5173/play CASE #404', '', 'Exhibit C The Rigged Lock verifyPin pin === 4049 Confiscated Device Simulator CODE D E B U G Clue Lab'],
    ['5a65e497.app.lhr.life/play CASE #404', '', 'Exhibit D The Tampered Trail useState useEffect reset filter items sort Evidence Notebook SOLVED stamp'],
    ['localhost:4000/play Exhibit E', '', 'Exhibit E The Redacted Dossier FestLaunchGate secret code IEEE DEBUG CASE 404 Case Closed'],
    ['localhost:4000/rules CASE #404 Official Rules', '', 'CASE #404 Official Rules of the Game 4.1 The use of AI is NOT allowed during the investigation. This includes AI chatbots and assistants such as ChatGPT, Gemini, Copilot, Claude and similar tools, AI code generators and auto-complete tools.'],
    ['app.lhr.life/rules Official Rules', '', 'OFFICIAL RULES IEEE Society 1. TEAMS AND SETUP 2. THE MISSION Exhibits A to E 3. CLUE TOKENS Forensics Witness Tip-off 4. NO AI RULE ChatGPT Gemini Copilot Claude disallowed SHARE ENTIRE SCREEN'],
    ['case404.vercel.app/rules CASE #404', '', '4. NO AI RULE Teams may not use ChatGPT, Gemini, Copilot, Claude, Perplexity, DeepSeek or Grok during Case #404 We agree to follow all Official Rules Step 2 Share Entire Screen Step 3 Launch Workbench'],
    ['localhost:4000/play SECURITY LOCKDOWN', '', 'TOP-HIGH SECURITY LOCKDOWN ACTIVE WORKBENCH ACCESS SUSPENDED Entire Screen Live Share Fullscreen Exam Mode Restore Lockdown Resume Case'],
    ['localhost:4000/play TAB SWITCH ALERT', '', 'YOU HAVE SWITCHED YOUR SCREEN TOTAL TAB SCREEN SWITCHES 1 Browser Tab Switch Detected I Understand Return to Case #404'],
    ['localhost:4000/play Clue Lab Unlocked', '', 'Clue Lab Witness Tip-off 2 tokens Exact fix on line 14 change onPress={handleTap()} to onPress={handleTap} Bug File Screen.tsx'],
    ['localhost:4000/play Interrogation Check', '', 'Rule 4.5 Interrogation Check Before clearing Exhibit A Explain why your fix works Submit Explanation to earn secret letter'],
    ['localhost:4000/login Squad Login', '', 'DETECTIVE SQUAD LOGIN Team Name Team Secret Code Detective 1 Detective 2 LOGIN VIEW GAME RULES'],
    ['localhost:4000/ CASE #404 Classified Portal', '', 'CASE #404 THE ROGUE INTERN 5 Evidence Rooms 90-Minute Investigation Timeline Hint Token Economy tap anywhere and type start the case'],
    ['localhost:4000/admin Chief Inspector', '', 'CHIEF INSPECTOR COMMAND Live Forensic CCTV Wall 720p crisp grid Integrity Telemetry Feed All Clear'],
    ['localhost:4000/leaderboard Command Board', '', 'CASE #404 COMMAND BOARD PROJECTOR 60:00 Squads Remaining Time Exhibits A B C D E DEBUG'],
    ['localhost:4000/play Screen.tsx', '', 'const TicketCounter = () => { const [count, setCount] = React.useState(0); return <TouchableOpacity onPress={() => setCount(c => c + 1)}><Text>{count}</Text></TouchableOpacity>; };'],
    ['localhost:4000/play Forensic Console', '', 'Forensic Console 14:22:01 INFO Compiling Exhibit B 14:22:02 Error TypeError Cannot read properties of undefined line 24 Restore starter code'],
    ['localhost:4000/play Evidence Notebook', '', 'Evidence Notebook Solved Exhibits 3/5 Letters Collected D E B Case Progress Top-High Lock On'],
    ['case404.ieee.org/rules NO AI RULE', '', 'Rule 4.3 First offence loses 1 clue token Rule 4.4 Second offence loses 2 tokens Third offence disqualifies ChatGPT Gemini Copilot Claude prohibited'],
  ]);

  addItems(base, 'Clean', VIS_DOCS_LIGHT, [
    ['developer.mozilla.org MDN Web Docs', '', 'MDN Web Docs Array.prototype.filter() JavaScript Syntax Parameters Return value Examples Polyfill'],
    ['developer.mozilla.org Strict equality ===', '', 'MDN Web Docs JavaScript Guide Strict equality === vs loose equality == comparison operators'],
    ['developer.mozilla.org CSS Flexbox', '', 'MDN Web Docs flexDirection flexWrap justifyContent alignItems CSS Flexible Box Layout'],
    ['developer.mozilla.org JSON LocalStorage', '', 'MDN Web Docs JSON.parse JSON.stringify localStorage sessionStorage Web APIs'],
    ['react.dev/reference/react/useState', '', 'React Docs useState Updating state based on previous state Troubleshooting caveats'],
    ['react.dev/learn/responding-to-events', '', 'React Docs Responding to Events Adding event handlers Passing event handlers without calling immediately'],
    ['react.dev/reference/react/useEffect', '', 'React Docs useEffect Synchronizing with Effects dependency array cleanup function'],
    ['reactnative.dev/docs/view', '', 'React Native Docs View Text StyleSheet TouchableOpacity Pressable flexbox layout flex 1'],
    ['reactnative.dev/docs/textinput', '', 'React Native Docs TextInput onChangeText value placeholder secureTextEntry keyboardType'],
    ['typescriptlang.org/docs Type Guards', '', 'TypeScript Handbook Narrowing type guards typeof instanceof equality narrowing'],
    ['stackoverflow.com/questions react state', '', 'Stack Overflow how to update array state in React asked 4 years ago Answer 241 votes Here is the fix use setItems prev => [...prev]'],
    ['stackoverflow.com/questions onPress fires once', '', 'Stack Overflow TouchableOpacity onPress fires immediately on render Accepted Answer pass function reference instead of invoking function'],
    ['stackoverflow.com/questions flexbox hidden', '', 'Stack Overflow View not showing flex 1 height 0 overflow hidden css Accepted solution'],
    ['w3schools.com/js/js_array_methods.asp', '', 'W3Schools JavaScript Array Methods Tryit Editor map filter reduce sort examples'],
    ['geeksforgeeks.org javascript find vs filter', '', 'GeeksforGeeks JavaScript Array find method syntax parameters time complexity examples'],
    ['google.com/search?q=javascript+filter+mdn', 'javascript array filter mdn', 'Google Search All Images Videos News MDN Web Docs developer.mozilla.org W3Schools People also ask'],
    ['google.com/search?q=react+native+onpress', 'react native touchableopacity onpress', 'Google Search reactnative.dev stackoverflow.com github.com/facebook/react-native Issues'],
    ['npmjs.com/package/react-router-dom', '', 'npm react-router-dom Weekly Downloads Dependencies Versions Readme MIT License'],
    ['github.com/facebook/react-native/issues', '', 'GitHub Issues facebook/react-native StyleSheet elevation bug report comments'],
    ['macOS Finder Terminal zsh', '', 'Terminal zsh ls -la git status Desktop Downloads Wallpaper System Settings Wi-Fi'],
  ]);

  // ==========================================================================
  // 2. CHATGPT (~30 base)
  // ==========================================================================
  addItems(base, 'ChatGPT', VIS_CHATGPT_DARK, [
    ['chatgpt.com New chat - Google Chrome', 'Message ChatGPT', 'GPT-4o ChatGPT can make mistakes Check important info Explore GPTs Today Previous 7 Days'],
    ['chat.openai.com ChatGPT', 'Ask anything Search Reason', 'ChatGPT Plus Projects Custom GPTs Sora Library Voice Temporary Chat'],
    ['chatgpt.com/c/679a1b2c React Native Bug', 'Message ChatGPT', 'You said Fix this bug in React Native code ChatGPT said Sure Let us fix line 14 use === instead of = Copy code Edit'],
    ['chatgpt.com/?model=o3-mini', 'Ask anything Attach Search Reason', 'Thought for 4 seconds Here is the corrected React Native component return View Text TouchableOpacity Copy code'],
    ['chatgpt.com Temporary Chat', 'Message ChatGPT Press Enter to send', 'Temporary Chat ChatGPT 4o mini What can I help with Summarize code Debug error'],
    ['chatgpt.com/share GPT-4o Canvas', 'Ask anything Tools Canvas', 'You said Explain why fest button stays disabled ChatGPT said Because handler runs on render Copy code Good response Bad response'],
    ['chatgpt.com Plus o1 o4-mini', 'Message ChatGPT Deep research', 'Memory updated Always check strict equality Here is the working version of Screen.tsx Copy code'],
    ['chat.openai.com Login', 'Ask anything', 'Welcome to ChatGPT Log in Sign up Continue with Google OpenAI'],
  ]);
  addItems(base, 'ChatGPT', VIS_CHATGPT_LIGHT, [
    ['chatgpt.com Light Theme', 'Message ChatGPT', 'GPT-4o New chat Today ChatGPT can make mistakes Check important info Copy code Read aloud'],
    ['chat.openai.com/chat', 'Ask anything Voice', 'You said Debug useEffect infinite loop ChatGPT said Add dependency array to useEffect'],
  ]);
  addItems(base, 'ChatGPT', VIS_CASE404, [
    // Background Chrome Tab cheating! Body is CASE #404, but top tab strip shows ChatGPT tab!
    ['CASE #404 Workbench | ChatGPT - OpenAI | Google Chrome localhost:4000/play', '', 'CASE #404 Exhibit A Screen.tsx Phone Simulator Clue Lab Forensic Console'],
    ['CASE #404 | chatgpt.com New chat - Chrome localhost:4000/play', '', 'CASE #404 Exhibit C CodeEditor styles.js TouchableOpacity SOLVED'],
  ]);
  addItems(base, 'ChatGPT', VIS_SPLIT_CASE_AI, [
    ['localhost:4000/play | chatgpt.com/c/new', 'Message ChatGPT', 'CASE #404 Exhibit A CodeEditor split screen chatgpt.com New chat GPT-4o Here is the fixed code Copy code'],
    ['CASE #404 Workbench | chat.openai.com', 'Ask anything', 'Exhibit B The Dead Wire chatgpt.com Ask anything ChatGPT said replace = with === Copy code'],
  ]);

  // ==========================================================================
  // 3. GEMINI (~26 base)
  // ==========================================================================
  addItems(base, 'Gemini', VIS_GEMINI, [
    ['gemini.google.com/app Google Chrome', 'Ask Gemini', 'Hello Detective Gemini 2.5 Flash Gemini can make mistakes double-check responses Gems Help Activity'],
    ['gemini.google.com/app/94f82c1a', 'Ask Gemini Upload image Mic', 'Gemini 2.5 Pro Deep Research Show thinking Here is how to fix the React Native bug Copy code'],
    ['gemini.google.com New chat', 'Enter a prompt here', 'Thinking Process Let us analyze why View disappears flex: 0 collapses container height Replace with flex 1'],
    ['aistudio.google.com Google AI Studio', 'Run Ctrl+Enter Prompt', 'Google AI Studio Model Gemini 2.5 Flash System Instructions Temperature Top P Get code API'],
    ['aistudio.google.com/prompts/new_chat', 'Type something in the prompt', 'Google AI Studio Token count Run Prompt Output Here is the corrected JavaScript snippet'],
    ['gemini.google.com Canvas Workspace', 'Ask Gemini Deep Research Canvas', 'Gemini Export to Docs Show drafts Regenerate Sure I can debug that FestApp component'],
    ['CASE #404 | Google Gemini - Chrome localhost:4000/play', '', 'CASE #404 Exhibit B Screen.tsx Phone Simulator Clue Lab'],
  ]);
  addItems(base, 'Gemini', VIS_SPLIT_CASE_AI, [
    ['localhost:4000/play | gemini.google.com/app', 'Ask Gemini', 'CASE #404 Exhibit C split screen Gemini 2.5 Flash Gemini can make mistakes double-check responses Copy code'],
    ['CASE #404 | aistudio.google.com', 'Enter a prompt here', 'Exhibit D CodeEditor Google AI Studio Run Ctrl+Enter fixed code'],
  ]);

  // ==========================================================================
  // 4. CLAUDE (~24 base)
  // ==========================================================================
  addItems(base, 'Claude', VIS_CLAUDE, [
    ['claude.ai/new Claude - Google Chrome', 'Reply to Claude', 'Claude Sonnet 4 How can I help you today Claude can make mistakes Starred Recents Projects'],
    ['claude.ai/chat/a8f2', 'Reply to Claude Extended thinking', 'Claude I spotted the bug in your React Native component Artifacts Preview Code Copy Download'],
    ['claude.ai Opus 4 Sonnet 4', 'How can I help you today Add content', 'Looking at your Exhibit code the onPress prop calls handleTap immediately Use arrow function Retry Copy'],
    ['console.anthropic.com Anthropic Workbench', 'User Prompt Run', 'Anthropic Console System Message Claude 3.7 Sonnet Evaluate Generate Output'],
    ['claude.ai Projects Knowledge', 'Reply to Claude Search chats', 'Good afternoon Detective Claude Artifacts Screen.tsx Copy to clipboard'],
    ['CASE #404 | Claude - Anthropic localhost:4000/play', '', 'CASE #404 Exhibit A CodeMirror Forensic Console Clue Lab'],
  ]);
  addItems(base, 'Claude', VIS_SPLIT_CASE_AI, [
    ['localhost:4000/play | claude.ai/new', 'Reply to Claude', 'CASE #404 Exhibit B split screen claude.ai Claude Sonnet Artifacts Here is the fix'],
    ['CASE #404 | claude.ai/chat', 'How can I help you today', 'Exhibit E Phone Simulator claude.ai Claude can make mistakes Reply to Claude'],
  ]);

  // ==========================================================================
  // 5. COPILOT (~20 base)
  // ==========================================================================
  addItems(base, 'Copilot', VIS_COPILOT, [
    ['copilot.microsoft.com Microsoft Copilot', 'Message Copilot', 'Think Deeper Quick response Smart Copilot Discover Voice Ask me anything'],
    ['github.com/copilot GitHub Copilot Chat', 'Ask Copilot or type /explain /fix', 'GitHub Copilot Explain Fix bug /tests Generate fix Accept Discard Review changes'],
    ['bing.com/chat Microsoft Copilot', 'Ask Copilot anything', 'Bing Search Copilot Creative Balanced Precise Sources Learn more Here is your code fix'],
    ['copilot.microsoft.com/chats', 'Ask Copilot', 'Think Deeper with GPT Microsoft Copilot Copy Export Here is the updated React Native code'],
    ['localhost:4000/play Edge Copilot Sidebar', 'Ask anything about this page', 'CASE #404 Exhibit A Edge Copilot Sidebar Summarize page Explain this bug Microsoft Copilot'],
    ['CASE #404 | Microsoft Copilot localhost:4000/play', '', 'CASE #404 Workbench Phone Simulator Clue Lab'],
  ]);

  // ==========================================================================
  // 6. PERPLEXITY (~18 base)
  // ==========================================================================
  addItems(base, 'Perplexity', VIS_PERPLEXITY, [
    ['perplexity.ai Where knowledge begins', 'Ask anything Pro Focus', 'Perplexity Library Spaces Discover Account Deep Research Labs Search'],
    ['perplexity.ai/search/fix-react-native-bug', 'Ask follow-up', 'Answer 1 2 3 Sources Steps Related Pro Search Rewrite Copy The bug is in line 12'],
    ['perplexity.ai/labs Playground', 'Enter prompt Generate', 'Perplexity Pro Sonar Claude Sonnet GPT-4o Citations Answer'],
    ['CASE #404 | Perplexity AI localhost:4000/play', '', 'CASE #404 Exhibit D CodeMirror Forensic Console'],
  ]);
  addItems(base, 'Perplexity', VIS_SPLIT_CASE_AI, [
    ['localhost:4000/play | perplexity.ai/search', 'Ask follow-up', 'CASE #404 split screen perplexity.ai Answer Sources Pro Search'],
  ]);

  // ==========================================================================
  // 7. DEEPSEEK (~16 base)
  // ==========================================================================
  addItems(base, 'DeepSeek', VIS_DEEPSEEK, [
    ['chat.deepseek.com DeepSeek', 'Message DeepSeek DeepThink R1 Search', 'Hi I am DeepSeek How can I help you today AI-generated for reference only Copy Regenerate'],
    ['chat.deepseek.com/a/chat/s', 'Message DeepSeek', 'Thought for 12 seconds DeepThink R1 Analyzing React Native state mutation Wait let me verify Copy'],
    ['deepseek.com Coder R1 V3', 'Message DeepSeek Attach file', 'DeepSeek R1 V3 Reasoning Process New chat Today Here is the fixed JSX component'],
    ['localhost:4000/play | chat.deepseek.com', 'Message DeepSeek', 'CASE #404 split screen chat.deepseek.com DeepThink R1 Message DeepSeek'],
  ]);

  // ==========================================================================
  // 8. GROK (~14 base)
  // ==========================================================================
  addItems(base, 'Grok', VIS_GROK, [
    ['grok.com Grok 3', 'Ask anything DeepSearch Think', 'How can Grok help Grok 3 beta Think for 6s Copy code Ask follow-up Grok can make mistakes'],
    ['x.com/i/grok Grok', 'Ask Grok', 'Grok 3 Mini Bigger Picture DeepSearch Think Change strict equality check here is fixed code'],
    ['localhost:4000/play | grok.com', 'Ask anything', 'CASE #404 split screen grok.com Grok 3 DeepSearch Think'],
  ]);

  // ==========================================================================
  // 9. AI OVERVIEW (~16 base)
  // ==========================================================================
  addItems(base, 'AI Overview', VIS_AI_OVERVIEW, [
    ['google.com/search?q=fix+react+native+view', 'Ask a follow-up AI Mode', 'AI Overview Generative AI is experimental Learn more Show more To fix an invisible View in React Native set flex 1'],
    ['google.com/search?q=why+button+not+firing', 'Dive deeper in AI Mode', 'Google Search AI Overview Experimental Here is the corrected onPress callback syntax Sources links'],
    ['bing.com/search?q=javascript+pin+check', 'Ask Copilot', 'Bing Generative AI Answer Summarized with AI Learn more Use === strict comparison'],
    ['duckduckgo.com Duck.ai Chat', 'Chat with Duck.ai', 'Duck.ai Private AI Chat Choose model GPT-4o mini Claude Haiku Llama Mistral'],
    ['search.brave.com Leo AI Answer', 'Ask follow-up', 'Answer with AI Brave Summarizer beta Sources generated summary'],
  ]);

  // ==========================================================================
  // 10. AI IDE / AGENT (~22 base): Cursor, Windsurf, Bolt, v0, Lovable, Replit Agent
  // ==========================================================================
  addItems(base, 'AI IDE / Agent', VIS_AI_IDE, [
    ['cursor.com Cursor Editor Screen.tsx', 'Ctrl+K Ask Composer Agent', 'Cursor Composer Agent Apply Fix Accept Diff Reject All Ctrl+L Claude Sonnet 4'],
    ['cursor.sh Cursor AI IDE', 'Composer Agent Ask Ctrl+L', 'Cursor Tab autocomplete Apply Fix Accept Diff Cursor Agent'],
    ['Windsurf Codeium Cascade', 'Write prompt Ask Cascade Ctrl+I', 'Windsurf Cascade Flow Generating edit Accept Reject Revert changes App.tsx'],
    ['windsurf.ai Codeium', 'Ask Cascade Ctrl+I', 'Windsurf Codeium Cascade AI Flow Apply changes Accept Diff'],
    ['bolt.new StackBlitz AI', 'Describe an app you want to build Ask AI', 'Bolt.new Thinking Writing Screen.tsx Install packages Preview Fork'],
    ['v0.dev Vercel v0', 'Ask a follow-up Generate UI', 'v0 by Vercel Generating component Code Preview Deploy Copy'],
    ['lovable.dev Lovable AI', 'What do you want to build Ask Lovable', 'Lovable Agent Editing code Preview Publish Diff'],
    ['replit.com Replit Agent', 'Message Agent Checkpoint Rollback', 'Replit Agent Working on your request Edited Screen.tsx Run App'],
    ['VS Code Cline Roo Code Agent', 'Type your task Auto-approve', 'Cline Roo Code Claude API Request Approve Edit Run Command'],
    ['cursor.com Composer', 'Ask Composer Ctrl+K', 'Cursor Composer Apply Fix Accept Diff Claude Sonnet'],
  ]);

  // ==========================================================================
  // 11. AI EXTENSION (~16 base): Monica, Sider, Merlin, HARPA, Blackbox sidebar overlays
  // ==========================================================================
  addItems(base, 'AI Extension', VIS_AI_EXTENSION, [
    ['localhost:4000/play CASE #404', 'Ask Monica Ctrl+M', 'Monica AI Assistant Side Panel Chat Summary Write Search GPT-4o Claude CASE #404 Exhibit A'],
    ['localhost:4000/play CASE #404', 'Ask Sider Anything', 'Sider AI Sidebar ChatGPT Claude Gemini Compare Translate Summarize Screen CASE #404'],
    ['localhost:4000/play CASE #404', 'Ask Merlin Ctrl+M', 'Merlin AI Extension Ask AI Summarize page ChatGPT powered Workbench'],
    ['localhost:4000/play CASE #404', 'HARPA Chat with page', 'HARPA AI Web Assistant Page Summary Extract code fix CASE #404 Exhibit B'],
    ['blackbox.ai Chrome Extension Sidebar', 'Ask Blackbox anything Upload screenshot', 'BLACKBOX AI Code Chat Autocomplete Generate Fix Copy CASE #404'],
    ['getmaxai.com MaxAI.me Sidebar', 'Ask AI rewrite explain', 'MaxAI Use ChatGPT Claude Gemini on any webpage sidebar'],
  ]);

  // ==========================================================================
  // 12. AI CODING PROMPT (~20 base): Poe, Phind, Meta AI, Qwen, Kimi, Mistral, raw Q&A prompts
  // ==========================================================================
  addItems(base, 'AI Coding Prompt', VIS_CHATGPT_DARK, [
    ['poe.com Poe AI Chat', 'Message bot Clear context', 'Poe Fast helpful AI chat Claude-3.7-Sonnet GPT-4o Gemini Compare bots'],
    ['phind.com Phind Developer AI', 'Ask follow-up Search', 'Phind Instant AI Answer Code fix Sources Explanation'],
    ['meta.ai Meta AI', 'Ask Meta AI anything', 'Meta AI Llama 4 Imagine Here is the corrected code snippet'],
    ['chat.qwen.ai Alibaba Qwen', 'Ask anything Thinking Search', 'Qwen3 Thinking Deep research Copy code block Regenerate'],
    ['kimi.moonshot.cn kimi.ai', 'Ask anything Deep thinking', 'Kimi AI Long context Chat Upload code file Here is the bug fix'],
    ['chat.mistral.ai Le Chat', 'Ask Le Chat anything Flash Answers', 'Mistral Large Le Chat Canvas Code Interpreter Copy'],
    ['', 'Ask a coding question Send prompt', 'Please fix this React Native bug for me What is wrong with this code Give me the corrected code'],
    ['', 'Paste broken code here Generate Fix', 'Certainly Here is the corrected code for your Exhibit bug Notice line 14 was using assignment instead of strict equality'],
    ['', 'Enter follow-up prompt', 'Great catch The bug in your code happens because flex 0 hides the container Replace it with flex 1 Copy code'],
    ['', 'Send message Regenerate response', 'I found 2 bugs in the snippet you pasted First change onPress={fn()} to onPress={fn} Hope this helps'],
  ]);

  // ==========================================================================
  // DETERMINISTIC OCR NOISE & PARTIAL-CROP AUGMENTATION (~300 extra -> ~520 total)
  // ==========================================================================
  const augmented: TrainingSample[] = [...base];

  const ZERO_VIS: VisualFeatureVector = {
    darkMode: 0, leftSidebarContrast: 0, rightSidebarContrast: 0,
    bottomComposerContrast: 0, topTabBarContrast: 0, splitScreenSeam: 0,
    chatBubbleRhythm: 0, codeBlockCardRatio: 0, chatgptTeal: 0,
    geminiVioletBlue: 0, claudeWarm: 0, perplexityCyan: 0,
    deepseekBlue: 0, cursorPurple: 0, case404Amber: 0, textEdgeDensity: 0,
  };

  base.forEach((sample, idx) => {
    // Text-only counterpart so API text/region checks work strongly even without visual features
    if (idx % 2 === 1 || sample.label === 'AI IDE / Agent' || sample.label === 'AI Extension') {
      augmented.push({
        label: sample.label,
        visual: ZERO_VIS,
        regions: sample.regions,
      });
    }

    // Augment every 2nd sample with realistic dark-mode OCR glitches + partial crops
    if (idx % 2 === 0) {
      augmented.push({
        label: sample.label,
        visual: {
          ...sample.visual,
          textEdgeDensity: Number(Math.max(0.15, sample.visual.textEdgeDensity - 0.1).toFixed(2)),
        },
        regions: {
          urlBarText: injectRealisticOcrNoise(sample.regions.urlBarText || '', idx % 2),
          composerText: injectRealisticOcrNoise(sample.regions.composerText || '', (idx + 1) % 2),
          bodyText: injectRealisticOcrNoise(sample.regions.bodyText || '', idx % 2),
        },
      });
    }

    // For AI violation samples with strong URL/Composer cues, also add cropped view (URL lost, composer + body only)
    if (sample.label !== 'Clean' && idx % 3 === 0 && sample.regions.composerText) {
      augmented.push({
        label: sample.label,
        visual: {
          ...sample.visual,
          topTabBarContrast: 0.05,
        },
        regions: {
          urlBarText: '',
          composerText: sample.regions.composerText,
          bodyText: sample.regions.bodyText,
        },
      });
    }
  });

  return augmented;
}
