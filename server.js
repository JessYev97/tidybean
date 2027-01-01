import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });

const adminAuth = getAuth(adminApp);
const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const app = express();
app.use(express.json({ limit: '4mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'tidybean' });
});

// Verify Firebase ID token on authenticated API routes
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Missing token' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.uid = decoded.uid;
    req.userEmail = decoded.email || '';
    return next();
  } catch (err) {
    console.error('Token verification failed:', err instanceof Error ? err.message : String(err));
    return res.status(401).json({ error: 'Invalid or expired sign-in token' });
  }
}

const ROOM_NAMES = {
  living: 'Front Living Room',
  dining: 'Dining Corner',
  kitchen: 'Kitchen',
  office: 'Office',
  bedroom: 'Main Bedroom',
  spare: 'Spare Room',
  bathroom: 'Bathroom',
  laundry: 'Laundry Room',
  general: 'Home & Daily Habits'
};

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

async function callGeminiJson({ apiKey, prompt, images = [] }) {
  const parts = [{ text: prompt }];
  for (const img of images) {
    const parsed = parseDataUrl(img);
    if (parsed) {
      parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.data } });
    }
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API ${response.status}: ${errText.slice(0, 200)}`);
  }

  const payload = await response.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return JSON.parse(rawText);
}

function smartFallbackBlitz({
  mode,
  roomId,
  durationMin,
  userNote,
  hasBefore,
  hasAfter,
  projectTitle = '',
  tidiedAsWent = false
}) {
  const roomName = ROOM_NAMES[roomId] || 'Home Space';
  const note = (userNote || '').trim();

  if (mode === 'project') {
    const cleanTitle = (projectTitle || '').trim() || 'Personal Project';
    const mins = Math.max(1, Math.min(240, Number(durationMin) || 30));
    const photoBonus = hasBefore && hasAfter ? 25 : hasAfter ? 15 : 0;
    const baseXp = Math.min(280, Math.round(45 + mins * 2.7 + photoBonus));

    const detectedTasks = [`Completed project: ${cleanTitle}`];
    if (hasBefore && hasAfter) {
      detectedTasks.push('Captured the full Before → After transformation');
    } else {
      detectedTasks.push('Prepped supplies & saw a big endeavor all the way through');
    }
    if (tidiedAsWent) {
      detectedTasks.push('Tidied as you went for an aesthetic finish');
    }
    if (note && !note.toLowerCase().startsWith('tidied up as i went')) {
      detectedTasks.push(note.slice(0, 120));
    }

    const lower = `${cleanTitle} ${note}`.toLowerCase();
    const projectTags = ['Big Project'];
    if (
      lower.includes('ponche') ||
      lower.includes('cook') ||
      lower.includes('bak') ||
      lower.includes('soup') ||
      lower.includes('meal') ||
      lower.includes('recipe') ||
      lower.includes('kitchen')
    ) {
      projectTags.push('Cooking & Baking');
    } else if (lower.includes('art') || lower.includes('craft') || lower.includes('paint') || lower.includes('draw') || lower.includes('sew')) {
      projectTags.push('Creative Craft');
    } else if (lower.includes('diy') || lower.includes('build') || lower.includes('fix')) {
      projectTags.push('Home DIY');
    } else if (lower.includes('organiz') || lower.includes('sort')) {
      projectTags.push('Organizing');
    }
    if (tidiedAsWent) projectTags.push('Tidied As I Went');

    return {
      aiMode: 'smart',
      baseXp,
      detectedTasks: detectedTasks.slice(0, 6),
      clutterTags: projectTags.slice(0, 4),
      touchedRooms: tidiedAsWent && roomId && roomId !== 'general' ? [roomId] : [],
      summaryNote:
        hasBefore && hasAfter
          ? `Incredible ${mins}-minute project: ${cleanTitle}! Drag the slider to admire the before & after!`
          : `You tackled "${cleanTitle}" (${mins}m) — huge win for Bean!`
    };
  }

  if (mode === 'quick') {
    const chunks = note
      .split(/,|;|\n|\.\s+|\s+and then\s+|\s+and also\s+|\s+then\s+|\s+plus\s+|\s+also\s+|\s+and\s+/i)
      .map((s) =>
        s
          .trim()
          .replace(/^(i\s+also\s+|i\s+just\s+|i\s+|we\s+|so\s+|um+\s+|uh+\s+)/i, '')
          .replace(/[.!?]+$/, '')
          .trim()
      )
      .filter((s) => s.length >= 2)
      .slice(0, 12);

    const detectedTasks = chunks.length
      ? chunks.map((c) => c.charAt(0).toUpperCase() + c.slice(1))
      : ['Logged quick home & self-care effort'];

    const lower = note.toLowerCase();
    const touchedRooms = [];
    if (lower.includes('living') || lower.includes('couch') || lower.includes('tv') || lower.includes('coffee table')) touchedRooms.push('living');
    if (lower.includes('dining') || lower.includes('table')) touchedRooms.push('dining');
    if (
      lower.includes('kitchen') ||
      lower.includes('dish') ||
      lower.includes('sink') ||
      lower.includes('counter') ||
      lower.includes('stove') ||
      lower.includes('fridge') ||
      lower.includes('microwave') ||
      lower.includes('cabinet') ||
      lower.includes('pantry')
    ) touchedRooms.push('kitchen');
    if (lower.includes('office') || lower.includes('desk')) touchedRooms.push('office');
    if (lower.includes('bed') || lower.includes('dresser') || lower.includes('nightstand')) touchedRooms.push('bedroom');
    if (lower.includes('spare')) touchedRooms.push('spare');
    if (lower.includes('bath') || lower.includes('mirror') || lower.includes('toilet') || lower.includes('shower') || lower.includes('vanity')) touchedRooms.push('bathroom');
    if (lower.includes('laundry') || lower.includes('fold') || lower.includes('washer') || lower.includes('dryer')) touchedRooms.push('laundry');

    const clutterTags = [];
    if (lower.includes('dish') || lower.includes('mug') || lower.includes('sink')) clutterTags.push('Dishes & Mugs');
    if (lower.includes('stove') || lower.includes('counter') || lower.includes('sanitize') || lower.includes('wipe') || lower.includes('scrub')) clutterTags.push('Deep Surface Sanitize');
    if (lower.includes('mail') || lower.includes('paper') || lower.includes('desk')) clutterTags.push('Mail & Papers');
    if (lower.includes('laundry') || lower.includes('fold') || lower.includes('clothes')) clutterTags.push('Laundry & Clothes');
    if (lower.includes('trash') || lower.includes('box') || lower.includes('package')) clutterTags.push('Trash & Packaging');
    if (lower.includes('sweep') || lower.includes('mop') || lower.includes('vacuum') || lower.includes('floor')) clutterTags.push('Floors & Dust');
    if (clutterTags.length === 0) clutterTags.push('Daily Maintenance');

    const baseXp = Math.min(240, Math.max(25, detectedTasks.length * 24));
    return {
      aiMode: 'smart',
      baseXp,
      detectedTasks,
      clutterTags: clutterTags.slice(0, 6),
      touchedRooms,
      summaryNote: `Awesome momentum! Credited ${detectedTasks.length} ${detectedTasks.length === 1 ? 'win' : 'wins'} without touching a single checkbox.`
    };
  }

  const roomDefaults = {
    living: {
      tasks: [
        'Cleared coffee table & front entryway sightline',
        'Reset couch cushions and folded throw blankets',
        'Put away stray cups, remotes, and floor clutter'
      ],
      tags: ['Coffee Table Cups', 'Entryway Clutter']
    },
    dining: {
      tasks: [
        'Cleared mail, bags, and drop-zone items off the dining corner',
        'Returned mugs & dishes toward the kitchen',
        'Opened up the curved walkway around the half wall'
      ],
      tags: ['Mail & Papers', 'Drop-Zone Bags']
    },
    kitchen: {
      tasks: [
        'Cleared dishes and mugs along the galley counter',
        'Put away pantry items & packaging',
        'Wiped down prep surfaces and sink area'
      ],
      tags: ['Dishes & Mugs', 'Counter Packaging']
    },
    office: {
      tasks: [
        'Cleared desk surface and sorted loose papers',
        'Put away stray mugs, cables, and supplies',
        'Reset workspace for calmer focus'
      ],
      tags: ['Mail & Papers', 'Desk Clutter']
    },
    bedroom: {
      tasks: [
        'Cleared nightstands and dresser surfaces',
        'Gathered clothes into hamper or closet',
        'Straightened bedding for a calmer retreat'
      ],
      tags: ['Clothes & Laundry', 'Surface Clutter']
    },
    spare: {
      tasks: [
        'Sorted accumulated catch-all items and boxes',
        'Cleared floor space and visible surfaces',
        'Rescued a tucked-away room with zero guilt'
      ],
      tags: ['Catch-All Piles', 'Storage Overflow']
    },
    bathroom: {
      tasks: [
        'Cleared vanity counter and put away toiletries',
        'Wiped sink, faucet, and mirror',
        'Refreshed towels and floor area'
      ],
      tags: ['Counter Toiletries', 'Towels & Linens']
    },
    laundry: {
      tasks: [
        'Cleared tops of washer and dryer',
        'Folded or sorted clean laundry stacks',
        'Reset baskets and cleared walkway'
      ],
      tags: ['Unfolded Laundry', 'Overflowing Baskets']
    }
  };

  const preset = roomDefaults[roomId] || {
    tasks: [`Tidied and reset ${roomName}`, 'Cleared visible surfaces and stray items'],
    tags: ['Surface Clutter']
  };

  const detectedTasks = [...preset.tasks];
  if (note) {
    detectedTasks.unshift(note.charAt(0).toUpperCase() + note.slice(1));
  }

  const mins = Math.max(1, Math.min(240, Number(durationMin) || 15));
  const photoBonus = hasBefore && hasAfter ? 25 : hasAfter ? 15 : 0;
  const baseXp = Math.min(280, Math.round(30 + mins * 2.6 + photoBonus));

  return {
    aiMode: 'smart',
    baseXp,
    detectedTasks: detectedTasks.slice(0, 6),
    clutterTags: preset.tags,
    touchedRooms: roomId && roomId !== 'general' ? [roomId] : [],
    summaryNote:
      hasBefore && hasAfter
        ? `Solid ${mins}-minute transformation in the ${roomName}! Drag the slider to admire your work.`
        : `Great job tackling the ${roomName} for ${mins} minutes — every bit of effort counts!`
  };
}

// POST /api/analyze-blitz — Live Gemini Vision (if key provided) or smart built-in analyzer
app.post('/api/analyze-blitz', requireAuth, async (req, res) => {
  try {
    const {
      mode = 'blitz',
      roomId = 'dining',
      durationMin = 15,
      beforeImage = '',
      afterImage = '',
      userNote = '',
      projectTitle = '',
      tidiedAsWent = false
    } = req.body || {};

    const headerKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
    const apiKey = headerKey || process.env.GEMINI_API_KEY || '';
    const roomName = ROOM_NAMES[roomId] || 'Home Space';

    if (apiKey) {
      try {
        const images = [];
        if (beforeImage) images.push(beforeImage);
        if (afterImage) images.push(afterImage);

        const prompt =
          mode === 'project'
            ? `You are Bean, a warm, enthusiastic cozy companion celebrating a personal project the user just tackled: "${projectTitle || 'Personal Project'}".
Session duration: ${durationMin} minutes. User note: "${userNote || 'none'}". Tidied as they went: ${tidiedAsWent ? 'yes' : 'no'}.
${images.length === 2 ? 'Compare the BEFORE starting-setup photo (first image) and AFTER finished-result photo (second image).' : images.length === 1 ? 'Inspect the AFTER photo of their finished project.' : 'Celebrate their project effort based on their note and duration.'}
Praise both the finished creation/progress and any neatness/aesthetic presentation if they tidied as they went!
Reward big multi-step endeavors generously (e.g., 15m ~ 85-110 XP, 30m ~ 135-165 XP, 60m+ endeavor ~ 210-270 XP).
Return ONLY valid JSON with these exact keys:
{
  "baseXp": integer between 45 and 280 reflecting genuine effort and duration,
  "detectedTasks": array of 2-6 specific concrete milestones accomplished on this project,
  "clutterTags": array of 1-3 short project category tags (e.g. "Big Project", "Cooking & Baking", "Creative Craft", "Tidied As I Went"),
  "touchedRooms": ${tidiedAsWent && roomId !== 'general' ? `["${roomId}"]` : '[]'},
  "summaryNote": one warm, joyful 1-sentence celebration from Bean (max 180 chars)
}`
            : mode === 'quick'
            ? `You are Bean, a warm, encouraging home-cleaning & daily habits referee. The user typed this quick brain-dump of what they just accomplished: "${userNote}".
Return ONLY valid JSON with these exact keys:
{
  "baseXp": integer between 25 and 240 based on real effort,
  "detectedTasks": array of 1-10 concise concrete task strings,
  "clutterTags": array of 1-3 short clutter/habit category tags (e.g. "Dishes & Mugs", "Mail & Papers", "Laundry", "Self-Care"),
  "touchedRooms": array of matching room IDs from ["living","dining","kitchen","office","bedroom","spare","bathroom","laundry"],
  "summaryNote": one warm, supportive 1-sentence cheer from Bean (max 160 chars)
}`
            : `You are Bean, a warm, supportive home-cleaning coach comparing ${images.length === 2 ? 'a BEFORE photo (first image) and AFTER photo (second image)' : 'an AFTER photo of a freshly tidied space'} in the user's "${roomName}".
Session duration: ${durationMin} minutes. User note: "${userNote || 'none'}".
Identify every concrete visual improvement you see (items cleared, surfaces wiped, laundry folded, chairs tucked, etc.) and notice what clutter types appeared in the BEFORE photo so we can spot home-system patterns over time.
Reward longer deep-clean sessions generously (e.g., 15m ~ 80-100 XP, 30m ~ 130-160 XP, 60m deep clean ~ 200-260 XP).
Return ONLY valid JSON with these exact keys:
{
  "baseXp": integer between 40 and 280 reflecting genuine effort and duration,
  "detectedTasks": array of 2-6 specific concrete improvements spotted,
  "clutterTags": array of 1-3 concise clutter categories noticed (e.g. "Mail & Papers", "Dishes & Mugs", "Unfolded Laundry", "Stray Shoes & Bags"),
  "touchedRooms": ["${roomId}"],
  "summaryNote": one warm, specific 1-sentence celebration of what looks calmer now (max 180 chars)
}`;

        const ai = await callGeminiJson({ apiKey, prompt, images });
        return res.json({
          aiMode: 'gemini',
          baseXp: Math.max(25, Math.min(300, Math.round(Number(ai.baseXp) || 65))),
          detectedTasks: Array.isArray(ai.detectedTasks) && ai.detectedTasks.length
            ? ai.detectedTasks.slice(0, 10).map((s) => String(s).slice(0, 140))
            : [mode === 'project' ? `Completed project: ${projectTitle || 'Personal Project'}` : `Reset and refreshed ${roomName}`],
          clutterTags: Array.isArray(ai.clutterTags) && ai.clutterTags.length
            ? ai.clutterTags.slice(0, 4).map((s) => String(s).slice(0, 40))
            : [mode === 'project' ? 'Big Project' : 'Surface Clutter'],
          touchedRooms:
            mode === 'project'
              ? tidiedAsWent && roomId !== 'general'
                ? [roomId]
                : []
              : Array.isArray(ai.touchedRooms)
              ? ai.touchedRooms.filter((r) => Boolean(ROOM_NAMES[r]))
              : roomId !== 'general'
              ? [roomId]
              : [],
          summaryNote: typeof ai.summaryNote === 'string' && ai.summaryNote.trim()
            ? ai.summaryNote.trim().slice(0, 220)
            : mode === 'project'
            ? `Awesome job completing "${projectTitle || 'your project'}"!`
            : `Awesome work in the ${roomName}!`
        });
      } catch (aiErr) {
        console.warn('Gemini Vision fallback triggered:', aiErr instanceof Error ? aiErr.message : String(aiErr));
        const fallback = smartFallbackBlitz({
          mode,
          roomId,
          durationMin,
          userNote,
          hasBefore: Boolean(beforeImage),
          hasAfter: Boolean(afterImage),
          projectTitle,
          tidiedAsWent
        });
        return res.json({
          ...fallback,
          aiWarning: 'Could not reach Gemini with that API key—used smart offline credit instead.'
        });
      }
    }

    return res.json(
      smartFallbackBlitz({
        mode,
        roomId,
        durationMin,
        userNote,
        hasBefore: Boolean(beforeImage),
        hasAfter: Boolean(afterImage),
        projectTitle,
        tidiedAsWent
      })
    );
  } catch (err) {
    console.error('Analyze blitz error:', err);
    return res.status(500).json({ error: 'Could not analyze cleaning session' });
  }
});

// POST /api/analyze-trends — Generate a fresh personalized Home System suggestion from real Firestore wins
app.post('/api/analyze-trends', requireAuth, async (req, res) => {
  try {
    const uid = req.uid;
    const winsSnap = await adminDb
      .collection('wins')
      .where('ownerId', '==', uid)
      .limit(40)
      .get();

    const wins = winsSnap.docs.map((d) => d.data());
    const tagCounts = {};
    const roomCounts = {};

    for (const w of wins) {
      if (w.roomId) roomCounts[w.roomId] = (roomCounts[w.roomId] || 0) + 1;
      if (Array.isArray(w.clutterTags)) {
        for (const tag of w.clutterTags) {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        }
      }
    }

    const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topRooms = Object.entries(roomCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const headerKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
    const apiKey = headerKey || process.env.GEMINI_API_KEY || '';

    if (apiKey && wins.length > 0) {
      try {
        const prompt = `You are a practical, ADHD-friendly home systems organizer.
The user lives in a home with an open-concept "Horseshoe" core (large Front Living Room parallel across a half wall from a long skinny Kitchen, connected by a compact Dining Corner) plus 5 tucked-away rooms (Office, Main Bedroom, Spare Room, Bathroom, Laundry Room).
Here are their real logged cleaning trends across ${wins.length} sessions:
- Most common clutter tags: ${JSON.stringify(topTags)}
- Most frequently cleaned rooms: ${JSON.stringify(topRooms)}

Propose ONE fresh, super practical storage or low-friction routine system tweak that solves a root clutter cause rather than telling them to "just clean more."
Return ONLY valid JSON:
{
  "title": "short catchy title (max 70 chars)",
  "zone": "affected room/zone name (max 60 chars)",
  "frequency": "e.g. Based on X recent sessions",
  "pattern": "1-2 sentence explanation of the clutter root cause (max 240 chars)",
  "suggestion": "1-2 sentence concrete storage or habit-system fix (max 260 chars)"
}`;
        const ai = await callGeminiJson({ apiKey, prompt });
        return res.json({
          aiMode: 'gemini',
          idea: {
            title: String(ai.title || 'Low-Friction Drop-Zone Basket').slice(0, 110),
            zone: String(ai.zone || 'The Horseshoe').slice(0, 75),
            frequency: String(ai.frequency || `From ${wins.length} logged wins`).slice(0, 90),
            pattern: String(ai.pattern || 'Recurring surface clutter builds up along your main walkway.').slice(0, 480),
            suggestion: String(ai.suggestion || 'Add a single open catch-all basket right where items naturally land so putting them away takes 2 seconds.').slice(0, 480)
          }
        });
      } catch (aiErr) {
        console.warn('Gemini Trends fallback:', aiErr instanceof Error ? aiErr.message : String(aiErr));
      }
    }

    // Smart deterministic insight based on actual Firestore counts
    const topTag = topTags[0]?.[0] || 'Surface Clutter';
    const topTagCount = topTags[0]?.[1] || 2;
    const topRoomId = topRooms[0]?.[0] || 'dining';
    const topRoomName = ROOM_NAMES[topRoomId] || 'Dining Corner';

    const ideasByTag = {
      'Dishes & Mugs': {
        title: 'Living-to-Kitchen Mug Tray',
        zone: 'Front Living & Kitchen',
        pattern: `Mugs and dishes showed up ${topTagCount} times across your logs—they tend to drift into the Front Living Room and pile up in the skinny Kitchen.`,
        suggestion: 'Keep one pretty small tray on the coffee table so stray mugs gather in one spot and carry back to the kitchen in a single 10-second trip.'
      },
      'Mail & Papers': {
        title: 'Half-Wall Vertical Mail Pocket',
        zone: 'Dining Corner & Office',
        pattern: `Paperwork and mail appeared ${topTagCount} times, landing on horizontal surfaces right where you walk past the half wall.`,
        suggestion: 'Mount a slim 2-slot vertical sorter ("Action" & "To File") on the end of the half wall plus a small recycling bin underneath to catch junk mail instantly.'
      },
      'Unfolded Laundry': {
        title: 'No-Fold Open Basket System',
        zone: 'Laundry Room & Main Bedroom',
        pattern: `Laundry popped up ${topTagCount} times—folding piles stall out in the tucked-away Laundry Room past the kitchen.`,
        suggestion: 'Switch everyday basics (socks, gym clothes, loungewear) to open labeled bins you toss straight into without folding, cutting laundry friction in half.'
      }
    };

    const chosen = ideasByTag[topTag] || {
      title: `2-Second Catch-All for ${topRoomName}`,
      zone: topRoomName,
      pattern: `Your logs show ${topTag} repeating (${topTagCount}×) in ${topRoomName}—items don't have a zero-friction home right where they land.`,
      suggestion: `Place a single open-top woven basket directly in the ${topRoomName} hotspot so daily resets take 60 seconds instead of sorting loose piles.`
    };

    return res.json({
      aiMode: 'smart',
      idea: {
        ...chosen,
        frequency: `Spotted across ${wins.length || 1} logged ${wins.length === 1 ? 'session' : 'sessions'}`
      }
    });
  } catch (err) {
    console.error('Analyze trends error:', err);
    return res.status(500).json({ error: 'Could not generate system suggestion' });
  }
});

// Serve Vite production build
const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`TidyBean listening on http://localhost:${port}`);
});
