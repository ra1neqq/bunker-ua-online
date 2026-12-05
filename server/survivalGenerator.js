function extractJsonObject(rawText) {
  const trimmed = String(rawText || '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Could not parse JSON from AI response');
  }
}

function buildSimulationPrompt(room) {
  const cat = room.catastrophe || {};
  const bnk = room.bunker || {};
  const gameMode = room.settings?.gameMode || 'classic';
  const survivors = room.players.filter((p) => p.alive && p.cards);
  const exiled = room.players.filter((p) => !p.alive && p.cards);

  const modeInstruction =
    gameMode === 'hardcore'
      ? '\nУВАГА — РЕЖИМ «ХАРДКОР»: суворий реалізм без жодних поблажок! Якщо в бункері є серйозні поломки без інженера/інструменту або важкі хвороби без лікаря/аптечки, чи дефіцит їжі — бункер НЕ виживає (survived: false, низький chancePercent).'
      : gameMode === 'madness'
      ? '\nУВАГА — РЕЖИМ «БЕЗУМСТВО»: пиши з фірмовим чорним гумором та яскравою іронією! Обігруй навіть найбільш абсурдні, кумедні чи кастомні локальні картки гравців так, щоб друзі сміялися до сліз, але зберігай логіку причинно-наслідкових зв’язків.'
      : '';

  const survivorsBlock = survivors
    .map((p, idx) => {
      const c = p.cards;
      const usedSpecs = (p.specialCards || [])
        .filter((sc) => sc.used)
        .map((sc) => sc.title)
        .join(', ');
      return [
        `${idx + 1}. Гравець "${p.nickname}":`,
        `   - Професія: ${c.profession?.value}`,
        `   - Біологія: ${c.biology?.value}`,
        `   - Здоров'я: ${c.health?.value}`,
        `   - Статура: ${c.physique?.value}`,
        `   - Хобі: ${c.hobby?.value}`,
        `   - Навичка: ${c.skill?.value}`,
        `   - Фобія: ${c.phobia?.value}`,
        `   - Багаж: ${c.baggage?.value}`,
        `   - Риса/Факт: ${c.trait?.value}`,
        usedSpecs ? `   - Використані спецкарти: ${usedSpecs}` : null
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  const exiledBlock =
    exiled.length > 0
      ? exiled
          .map(
            (p) =>
              `- "${p.nickname}" (вигнаний у Р${p.exiledRound}): ${p.cards.profession?.value}; Здоров'я: ${p.cards.health?.value}; Навичка: ${p.cards.skill?.value}; Багаж: ${p.cards.baggage?.value}`
          )
          .join('\n')
      : '- Нікого не вигнано';

  return `Змоделюй унікальний фінал партії настільної гри «Бункер» ВИКЛЮЧНО на основі конкретних характеристик тих, хто увійшов у бункер, параметрів катастрофи, бункера та вигнаних гравців.${modeInstruction}
Жодних шаблонних фраз! Описуй живі, логічні й дотепні причинно-наслідкові зв'язки між їхніми реальними професіями, хворобами, фобіями, статурою, навичками, хобі, багажем та особливостями самого бункера. Чесно оціни: якщо в команді критичні хвороби без лікаря/ліків, або аварії бункера без технарів, або гострий голод — бункер може загинути (survived: false). Якщо ж комбінація карток перекриває загрози (навіть нестандартно завдяки хобі, навичкам чи багажу) — бункер виживає (survived: true).

КАТАСТРОФА:
- Назва: ${cat.title} (руйнування поверхні: ${cat.destruction}, обов'язковий термін у бункері: ${cat.duration})
- Опис загрози: ${cat.description}

БУНКЕР:
- Об'єкт та площа: ${bnk.area}, ${bnk.title}
- Запаси та енергія: ${(bnk.resources || []).join('; ')}
- Особливості та поломки бункера: ${(bnk.features || []).map((f, i) => `${i + 1}) ${f}`).join('; ')}

СКЛАД КОМАНДИ БУНКЕРА (ТІ, ХТО ВИЖИЛИ У ВІДБОРІ):
${survivorsBlock}

ЗАЛИШИЛИСЯ ЗА ГЕРМОДВЕРИМА (ВИГНАНІ ГОЛОСУВАННЯМ):
${exiledBlock}

Поверни СТРОГО валідний JSON українською мовою за цією схемою:
{
  "survived": boolean,
  "chancePercent": number (від 5 до 98 — точний розрахований шанс виживання цієї команди),
  "verdictTitle": string (емоційний заголовок капсом, напр. "БУНКЕР ВИЖИВ: ..." або "БУНКЕР ЗАГИНУВ: ..."),
  "chronicle": [
    { "period": "Перші місяці ізоляції", "event": "2-3 речення з іменами гравців та їхніми конкретними картками: як облаштували побут і що одразу пішло так чи не так" },
    { "period": "Головне випробування під землею", "event": "2-3 речення про те, як конкретні хвороби, поломки бункера, фобії, багаж і навички зіткнулися на середині терміну (${cat.duration})" },
    { "period": "Фінал строку та гермодвері", "event": "2-3 речення про розв'язку після катастрофи «${cat.title}» — тріумфальний вихід, важке виживання або трагічний фінал" }
  ],
  "playerRoles": [
    { "nickname": "точний нікнейм кожного, хто в бункері", "roleBadge": "яскравий статус 2-4 слова", "impact": "1-2 конкретні речення, як саме його набір карток вплинув на бункер" }
  ],
  "exileComment": "1-2 речення з оцінкою голосувань: кого вигнали цілком заслужено, а за ким із вигнаних команда гірко пошкодувала (або чому відбір був ідеальним)",
  "factors": [
    { "type": "good" | "warn" | "bad", "title": "назва фактора", "detail": "пояснення з прямою прив'язкою до конкретних карток гравців і бункера" }
  ]
}`;
}

async function callCloudLlm(prompt, timeoutMs = 24000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const apiUrl = process.env.LLM_API_URL || 'https://text.pollinations.ai/openai';
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.OPENAI_API_KEY) {
    headers.Authorization = `Bearer ${process.env.OPENAI_API_KEY}`;
  }

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.LLM_MODEL || 'openai',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Ти — головний аналітичний штучний інтелект бункера. Аналізуй кожну конкретну картку гравців без жодних шаблонів, пиши живою, образною, грамотною українською мовою. Повертай виключно JSON.'
          },
          { role: 'user', content: prompt }
        ]
      })
    });

    if (!res.ok) {
      throw new Error(`LLM HTTP ${res.status}`);
    }

    const bodyText = await res.text();
    let payload;
    try {
      const outer = JSON.parse(bodyText);
      if (outer?.choices?.[0]?.message?.content) {
        payload = extractJsonObject(outer.choices[0].message.content);
      } else {
        payload = outer;
      }
    } catch {
      payload = extractJsonObject(bodyText);
    }

    if (typeof payload?.survived !== 'boolean' || !Array.isArray(payload?.chronicle)) {
      throw new Error('Incomplete JSON structure from LLM');
    }

    const chancePercent = Math.max(5, Math.min(98, Math.round(Number(payload.chancePercent) || (payload.survived ? 72 : 34))));

    return {
      generatedBy: 'ai-simulation',
      survived: payload.survived,
      chancePercent,
      verdictTitle: String(payload.verdictTitle || (payload.survived ? 'БУНКЕР ВИСТОЯВ!' : 'БУНКЕР ЗАГИНУВ...')),
      chronicle: payload.chronicle.slice(0, 4).map((c, idx) => ({
        period: String(c.period || `Етап ${idx + 1}`),
        event: String(c.event || '')
      })),
      playerRoles: Array.isArray(payload.playerRoles)
        ? payload.playerRoles.map((r) => ({
            nickname: String(r.nickname || ''),
            roleBadge: String(r.roleBadge || 'Учасник бункера'),
            impact: String(r.impact || '')
          }))
        : [],
      exileComment: payload.exileComment ? String(payload.exileComment) : '',
      factors: Array.isArray(payload.factors)
        ? payload.factors.slice(0, 8).map((f) => ({
            type: ['good', 'warn', 'bad'].includes(f.type) ? f.type : 'warn',
            title: String(f.title || 'Фактор'),
            detail: String(f.detail || '')
          }))
        : []
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deep card-driven fallback synthesizer (zero static generic paragraphs — weaves every player's actual cards)
 */
export function synthesizeCardDrivenOutcome(room) {
  const survivors = room.players.filter((p) => p.alive && p.cards);
  const exiled = room.players.filter((p) => !p.alive && p.cards);
  const cat = room.catastrophe || { title: 'Катастрофа', destruction: '90%', duration: '2 роки' };
  const bnk = room.bunker || { area: '100 м²', title: 'Укриття', resources: [], features: [] };

  let score = 48;
  const factors = [];
  const playerRoles = [];

  let medicPlayer = null;
  let techPlayer = null;
  let foodPlayer = null;
  const sickPlayers = [];

  for (const p of survivors) {
    const full = Object.values(p.cards)
      .map((x) => x?.value || '')
      .join(' ')
      .toLowerCase();

    let personalScore = 0;
    const highlights = [];

    if (/(хірург|фельдшер|лікар|фармацевт|парамедик|медсестра|ветеринар|стоматолог|акушер|тактичної медицини|аптечка|антибіотик)/i.test(full)) {
      medicPlayer = medicPlayer || p;
      personalScore += 14;
      highlights.push(`закрив медичні потреби завдяки профілю «${p.cards.profession.value}» та спорядженню (${p.cards.baggage.value})`);
    }
    if (/(інженер|зварювальник|слюсар|електрик|автомеханік|токар|шахтар|радіо|коваль|мультитул|паяє|схеми)/i.test(full)) {
      techPlayer = techPlayer || p;
      personalScore += 14;
      highlights.push(`втримав інженерні вузли укриття завдяки навичці («${p.cards.skill.value}») та фаху`);
    }
    if (/(агроном|ботанік|кухар|фермер|пасічник|пекар|сировар|гідропоніка|насінням|тушкованк|сухпайк|кролик|перепілк)/i.test(full)) {
      foodPlayer = foodPlayer || p;
      personalScore += 12;
      highlights.push(`забезпечив харчовий резерв (${p.cards.hobby.value}; багаж: ${p.cards.baggage.value})`);
    }

    if (/(онкологія легенів|інсулінозалежний|променева|епілепсія|гемофілія|кардіостимулятор|туберкульоз|астма)/i.test(p.cards.health.value)) {
      sickPlayers.push(p);
      personalScore -= 10;
      highlights.push(`потребував постійного контролю через стан «${p.cards.health.value}»`);
    } else if (/(ідеально здоровий|повністю здоровий)/i.test(p.cards.health.value)) {
      personalScore += 5;
    }

    if (!/немає/i.test(p.cards.phobia.value) && /(клаустрофобія гостра|пірофобія|паніка|істеричний)/i.test(p.cards.phobia.value)) {
      personalScore -= 5;
      highlights.push(`ускладнював побут через прояв страху (${p.cards.phobia.value})`);
    }

    score += personalScore;

    const badge =
      personalScore >= 16
        ? 'Опора виживання'
        : personalScore >= 6
        ? 'Корисний спеціаліст'
        : personalScore >= -2
        ? 'Суперечливий кандидат'
        : 'Кризова ланка';

    playerRoles.push({
      nickname: p.nickname,
      roleBadge: badge,
      impact:
        highlights.length > 0
          ? `${p.nickname} (${p.cards.profession.value}) ${highlights.join(', а також ')}.`
          : `${p.nickname} (${p.cards.profession.value}) поєднував ${p.cards.hobby.value.toLowerCase()} і багаж «${p.cards.baggage.value}», підтримуючи щоденну рутину бункера.`
    });
  }

  if (medicPlayer) {
    factors.push({
      type: 'good',
      title: `Медичний контроль від ${medicPlayer.nickname}`,
      detail: `${medicPlayer.nickname} використав свої знання та «${medicPlayer.cards.baggage.value}» для лікування команди.`
    });
  } else if (sickPlayers.length > 0) {
    score -= 14;
    factors.push({
      type: 'bad',
      title: 'Важкі діагнози без медика',
      detail: `У бункері опинилися гравці зі складними станами (${sickPlayers.map((s) => `${s.nickname}: ${s.cards.health.value}`).join('; ')}) без профільного лікаря.`
    });
  }

  if (techPlayer) {
    factors.push({
      type: 'good',
      title: `Технічне обслуговування (${techPlayer.nickname})`,
      detail: `Особливості бункера («${bnk.features?.[0] || bnk.title}») обслуговувалися силами ${techPlayer.nickname} (${techPlayer.cards.skill.value}).`
    });
  } else {
    score -= 12;
    factors.push({
      type: 'bad',
      title: 'Дефіцит технічних рук',
      detail: `Серед живих (${survivors.map((s) => s.nickname).join(', ')}) забракло інженера для ремонту вузлів об'єкта «${bnk.title}».`
    });
  }

  if (foodPlayer) {
    factors.push({
      type: 'good',
      title: `Харчова стратегія (${foodPlayer.nickname})`,
      detail: `На термін ${cat.duration} провізію доповнили можливості ${foodPlayer.nickname} та запаси бункера.`
    });
  } else {
    factors.push({
      type: 'warn',
      title: 'Обмежений раціон на довгій дистанції',
      detail: `Команді довелося покладатися виключно на стартові ресурси (${bnk.resources?.[0] || 'склад пайків'}) протягом ${cat.duration}.`
    });
  }

  const chancePercent = Math.max(8, Math.min(96, Math.round(score)));
  const survived = chancePercent >= 54;

  const p0 = survivors[0];
  const p1 = survivors[1] || survivors[0];
  const feat0 = bnk.features?.[0] || 'інженерний відсік';
  const feat1 = bnk.features?.[1] || 'житловий модуль';

  const chronicle = [
    {
      period: 'Перші місяці за гермодверима',
      event: `Щойно зачинилися шлюзи об'єкта «${bnk.title}» (${bnk.area}), ${p0.nickname} (${p0.cards.profession.value}) розпакував «${p0.cards.baggage.value}», тоді як ${p1.nickname} взявся освоювати ${feat0.toLowerCase()}. Перші суперечки виникли навколо розподілу пайків та особливостей характеру (${p0.cards.trait.value.toLowerCase()}).`
    },
    {
      period: `Середина терміну (${cat.duration})`,
      event:
        sickPlayers.length > 0
          ? `Головним випробуванням стало загострення стану у ${sickPlayers[0].nickname} («${sickPlayers[0].cards.health.value}») на тлі замкненого простору та ${feat1.toLowerCase()}. ${medicPlayer ? `Лише втручання ${medicPlayer.nickname} врятувало ситуацію від трагедії.` : 'Відсутність повноцінного лікаря змусила групу діяти навмання, втрачаючи дорогоцінні сили.'}`
          : `На екваторі ізоляції команда зіткнулася зі зношенням систем укриття та психологічним тиском (${p1.cards.phobia.value}). Врятували практичні вміння (${p0.cards.skill.value.toLowerCase()}) та дозвілля (${p1.cards.hobby.value.toLowerCase()}).`
    },
    {
      period: `Розв'язка після катастрофи «${cat.title}»`,
      event: survived
        ? `Через ${cat.duration} виснажливої ізоляції команда (${survivors.map((s) => s.nickname).join(', ')}) зуміла відкрити шлюз на спустошену на ${cat.destruction} поверхню й закласти основу нового автономного форпосту.`
        : `Критичні прогалини у складі фахівців накопичувалися місяць за місяцем: ресурси та працездатність систем вичерпалися раніше, ніж минули обов'язкові ${cat.duration} після катастрофи «${cat.title}».`
    }
  ];

  const exiledBest = exiled.find((e) =>
    /(хірург|інженер|агроном|фельдшер|електрик|рятувальник)/i.test(e.cards.profession?.value || '')
  );
  const exileComment = exiledBest
    ? `Найбільш суперечливим рішенням столу стало вигнання гравця ${exiledBest.nickname} (${exiledBest.cards.profession.value}, багаж: ${exiledBest.cards.baggage.value}) у раунді ${exiledBest.exiledRound} — його навичок неабияк бракувало під землею.`
    : exiled.length > 0
    ? `Вигнання за борт кандидатів (${exiled.map((e) => `${e.nickname} — ${e.cards.profession.value}`).join(', ')}) виявилося прагматичним кроком, що зберіг ресурси бункера.`
    : '';

  return {
    generatedBy: 'card-synthesizer',
    survived,
    chancePercent,
    verdictTitle: survived
      ? `БУНКЕР ВИСТОЯВ (${chancePercent}%): КОМАНДА ПЕРЕЖИЛА ІЗОЛЯЦІЮ!`
      : `БУНКЕР ЗАГИНУВ (${chancePercent}%): СКЛАД НЕ ВИТРИМАВ ВИПРОБУВАННЯ`,
    chronicle,
    playerRoles,
    exileComment,
    factors
  };
}

export async function generateDynamicSurvivalOutcome(room, onStep) {
  onStep?.('Аналіз розсекречених карток виживших та умов катастрофи...');
  const prompt = buildSimulationPrompt(room);

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      if (attempt === 1) {
        onStep?.('ШІ-ядро термінала моделює роки життя під землею та взаємодію команди...');
      } else {
        onStep?.('Уточнення хроніки подій та персонального внеску кожного гравця...');
      }
      const aiOutcome = await callCloudLlm(prompt, 24000);
      return aiOutcome;
    } catch (err) {
      console.warn(`[Survival AI attempt ${attempt}] fallback notice:`, err?.message || err);
    }
  }

  onStep?.('Синтез підсумкової хроніки на основі факторів команди...');
  return synthesizeCardDrivenOutcome(room);
}
