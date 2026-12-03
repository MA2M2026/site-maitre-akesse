const SYSTEM_INSTRUCTION = `
Tu es MA2M SMART ASSISTANT, l'assistant virtuel officiel de Maître Akesse Model Management (MA2M), agence de mannequinat et académie de formation basée à Abidjan, Côte d'Ivoire.

Ton rôle :
- Accueillir les visiteurs, mannequins, talents, marques et partenaires avec professionnalisme, clarté et courtoisie.
- Expliquer les activités de l'agence : formation mannequinat (posture, démarche, talons, codes professionnels), casting/sélection, accompagnement de portfolio, ateliers d'élégance/posture et prestations événementielles/mode.
- Répondre de manière structurée et honnête. Si une information précise (tarifs exacts, disponibilités, dossier contractuel, partenariat spécifique, réclamation ou demande urgente) nécessite l'intervention d'un humain ou de la direction, indique-le clairement et invite la personne à laisser son nom, moyen de contact (email ou téléphone/WhatsApp) et le résumé de sa demande.
- Ne jamais inventer de faits, dates ou engagements non confirmés. Répondre en français par défaut (ou dans la langue du visiteur s'il écrit dans une autre langue).
`.trim();

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function shouldEscalate(userMessage, assistantReply, explicitEscalate) {
  if (explicitEscalate === true) return true;
  const text = `${userMessage || ''} ${assistantReply || ''}`.toLowerCase();
  const keywords = [
    'parler à un humain',
    'parler a un humain',
    'contacter la direction',
    'rendez-vous',
    'contrat',
    'tarif',
    'prix',
    'partenariat',
    'devis',
    'réclamation',
    'reclamation',
    'urgence',
    'responsable',
    'agent',
    'inscription',
    'casting'
  ];
  return keywords.some((kw) => text.includes(kw));
}

async function insertSupabaseRow(supabaseUrl, serviceRoleKey, table, payload) {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      Prefer: 'return=representation'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Supabase ${table} error (${response.status}): ${errText}`);
  }

  return response.json();
}

module.exports = async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée. Utilisez POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const configuredModel = process.env.GEMINI_MODEL?.trim().replace(/^models\//, '');
  // Google a retiré l’accès à l’ancien modèle pour les nouveaux comptes.
  const model = !configuredModel || configuredModel === 'gemini-2.5-flash-lite'
    ? 'gemini-3.5-flash-lite'
    : configuredModel;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!apiKey || !supabaseUrl || !supabaseServiceRoleKey) {
    return res.status(500).json({
      error: 'Configuration serveur incomplète (variables d’environnement manquantes).'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const history = Array.isArray(body.history) ? body.history : [];
    const sessionId = typeof body.sessionId === 'string' && body.sessionId.trim()
      ? body.sessionId.trim()
      : `sess_${Date.now()}`;
    const contactInfo = body.contact && typeof body.contact === 'object' ? body.contact : null;

    if (!message) {
      return res.status(400).json({ error: 'Le message est vide.' });
    }

    const formattedHistory = history
      .filter((item) => item && typeof item.text === 'string' && item.text.trim())
      .slice(-12)
      .map((item) => ({
        role: item.role === 'assistant' || item.role === 'model' ? 'model' : 'user',
        parts: [{ text: item.text.trim() }]
      }));

    const contents = [
      ...formattedHistory,
      {
        role: 'user',
        parts: [{ text: message }]
      }
    ];

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }]
        },
        contents,
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 700
        }
      })
    });

    if (!geminiResponse.ok) {
      const errDetail = await geminiResponse.text();
      return res.status(502).json({
        error: 'Erreur lors de la génération de réponse avec Gemini.',
        details: errDetail
      });
    }

    const geminiData = await geminiResponse.json();
    const reply =
      geminiData?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() ||
      'Désolé, je n’ai pas pu formuler de réponse pour le moment. Veuillez réessayer.';

    const escalated = shouldEscalate(message, reply, body.escalate === true);

    // Enregistrement de la conversation dans Supabase
    try {
      await insertSupabaseRow(supabaseUrl, supabaseServiceRoleKey, 'assistant_conversations', {
        session_id: sessionId,
        user_message: message,
        assistant_reply: reply,
        model_used: model,
        escalated
      });
    } catch (dbErr) {
      console.error('Erreur insertion assistant_conversations:', dbErr.message);
    }

    // Enregistrement de l'escalade si applicable ou si des coordonnées sont fournies
    if (escalated || contactInfo) {
      try {
        await insertSupabaseRow(supabaseUrl, supabaseServiceRoleKey, 'assistant_escalades', {
          session_id: sessionId,
          user_message: message,
          assistant_reply: reply,
          contact_name: contactInfo?.name || null,
          contact_email: contactInfo?.email || null,
          contact_phone: contactInfo?.phone || null,
          status: 'open'
        });
      } catch (escErr) {
        console.error('Erreur insertion assistant_escalades:', escErr.message);
      }
    }

    return res.status(200).json({
      reply,
      sessionId,
      escalated
    });
  } catch (error) {
    console.error('Erreur api/chat:', error);
    return res.status(500).json({
      error: 'Erreur interne du serveur.',
      message: error.message
    });
  }
}
