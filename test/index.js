const assert = require('assert');
const {validate, validateVerb, validateApp, validateCommand, normalizeJambones} = require('..');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL: ${name}`);
    console.log(`        ${err.message}`);
  }
}

function assertThrows(fn, pattern) {
  try {
    fn();
    throw new Error('expected an error but none was thrown');
  } catch (err) {
    if (pattern && !pattern.test(err.message)) {
      throw new Error(`expected error matching ${pattern}, got: ${err.message}`);
    }
  }
}

/* ---- normalizeJambones ---- */
console.log('\nnormalizeJambones');

test('accepts {verb: "say", ...} format', () => {
  const result = normalizeJambones(console, [{verb: 'say', text: 'hi'}]);
  assert.deepStrictEqual(result, [{say: {text: 'hi'}}]);
});

test('accepts {say: {...}} format', () => {
  const result = normalizeJambones(console, [{say: {text: 'hi'}}]);
  assert.deepStrictEqual(result, [{say: {text: 'hi'}}]);
});

test('applies verb transforms (stream -> listen)', () => {
  const result = normalizeJambones(console, [{verb: 'stream', url: 'wss://x'}]);
  assert.strictEqual(Object.keys(result[0])[0], 'listen');
});

test('applies verb transforms (openai_s2s -> llm with vendor)', () => {
  const result = normalizeJambones(console, [{verb: 'openai_s2s', model: 'gpt-4o'}]);
  assert.strictEqual(Object.keys(result[0])[0], 'llm');
  assert.strictEqual(result[0].llm.vendor, 'openai');
});

test('applies verb transforms (qwen_s2s -> llm with vendor)', () => {
  const result = normalizeJambones(console, [{verb: 'qwen_s2s', model: 'qwen3.5-omni-flash-realtime'}]);
  assert.strictEqual(Object.keys(result[0])[0], 'llm');
  assert.strictEqual(result[0].llm.vendor, 'qwen');
});

test('applies verb transforms (gptlive_s2s -> llm with vendor)', () => {
  const result = normalizeJambones(console, [{verb: 'gptlive_s2s', model: 'gpt-live-1.1'}]);
  assert.strictEqual(Object.keys(result[0])[0], 'llm');
  assert.strictEqual(result[0].llm.vendor, 'gptlive');
});

test('applies verb transforms (voicelive_s2s -> llm with vendor)', () => {
  const result = normalizeJambones(console, [{verb: 'voicelive_s2s', model: 'gpt-realtime'}]);
  assert.strictEqual(Object.keys(result[0])[0], 'llm');
  assert.strictEqual(result[0].llm.vendor, 'voicelive');
});

test('rejects non-array input', () => {
  assertThrows(() => normalizeJambones(console, 'not an array'), /must be array/);
});

test('rejects object missing verb property', () => {
  assertThrows(() => normalizeJambones(console, [{foo: 1, bar: 2}]), /missing verb/);
});

/* ---- validateVerb ---- */
console.log('\nvalidateVerb');

test('accepts valid say verb', () => {
  validateVerb('say', {text: 'hello'}, console);
});

test('accepts valid gather with digit input', () => {
  validateVerb('gather', {input: ['digits'], numDigits: 1, actionHook: '/test'}, console);
});

test('accepts valid gather with speech input', () => {
  validateVerb('gather', {input: ['speech'], actionHook: '/test', timeout: 10}, console);
});

test('rejects unknown verb', () => {
  assertThrows(() => validateVerb('bogus', {}, console), /invalid instruction/);
});

test('rejects gather with invalid input values', () => {
  assertThrows(() => validateVerb('gather', {input: ['invalid']}, console));
});

/* ---- elevenlabs recognizer options ---- */
console.log('\nelevenlabs recognizer options');

test('accepts elevenlabs commitStrategy turn_prediction', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'elevenlabs', elevenlabsOptions: {commitStrategy: 'turn_prediction'}}
  }, console);
});

test('rejects unknown elevenlabs commitStrategy', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'elevenlabs', elevenlabsOptions: {commitStrategy: 'semantic'}}
  }, console));
});

/* ---- recognizer hints ---- */
console.log('\nrecognizer hints');

test('accepts string hints', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', language: 'en-US', hints: ['hello', 'world']}
  }, console);
});

test('accepts object hints with phrase and boost', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', language: 'fr-FR', hints: [
      {phrase: '11h', boost: 30},
      {phrase: 'midi', boost: 20}
    ]}
  }, console);
});

test('accepts object hints with phrase only', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', hints: [{phrase: 'hello'}]}
  }, console);
});

test('accepts mixed string and object hints', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', hints: ['hello', {phrase: 'world', boost: 10}]}
  }, console);
});

test('rejects numeric hints', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', hints: [123]}
  }, console));
});

test('rejects object hints missing phrase', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', hints: [{boost: 30}]}
  }, console));
});

/* ---- recognizer googleOptions ---- */
console.log('\nrecognizer googleOptions');

test('accepts googleOptions with parentPath', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'google',
      googleOptions: {parentPath: 'projects/my-proj/locations/global'}
    }
  }, console);
});

test('accepts googleOptions with parentPath alongside recognizerId', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'google',
      googleOptions: {
        serviceVersion: 'v2',
        recognizerId: 'my-recognizer',
        parentPath: 'projects/my-proj/locations/us-central1'
      }
    }
  }, console);
});

test('rejects non-string parentPath', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', googleOptions: {parentPath: 123}}
  }, console));
});

test('accepts googleOptions for the gemini transcription models', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'google',
      model: 'gemini-3.5-transcribe-live',
      googleOptions: {
        mode: 'SMART',
        customVocabulary: ['jambonz', 'drachtio']
      }
    }
  }, console);
});

test('rejects unknown gemini transcription mode', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', googleOptions: {mode: 'smart'}}
  }, console));
});

test('rejects non-string customVocabulary entries', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', googleOptions: {customVocabulary: [123]}}
  }, console));
});

test('rejects unknown property in googleOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'google', googleOptions: {bogusField: 'x'}}
  }, console));
});

/* ---- recognizer speechmaticsOptions ---- */
console.log('\nrecognizer speechmaticsOptions');

test('accepts speechmaticsOptions with model', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'speechmatics',
      speechmaticsOptions: {
        transcription_config: {model: 'enhanced'}
      }
    }
  }, console);
});

test('accepts speechmaticsOptions with model melia-1', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'speechmatics',
      speechmaticsOptions: {
        transcription_config: {model: 'melia-1'}
      }
    }
  }, console);
});

test('accepts speechmaticsOptions with a future model name (no enum)', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'speechmatics',
      speechmaticsOptions: {
        transcription_config: {model: 'melia-2'}
      }
    }
  }, console);
});

test('still accepts deprecated operating_point', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'speechmatics',
      speechmaticsOptions: {
        transcription_config: {operating_point: 'enhanced'}
      }
    }
  }, console);
});

test('accepts transcript_filtering_config with replacements only', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'speechmatics',
      speechmaticsOptions: {
        transcription_config: {
          transcript_filtering_config: {
            replacements: [{from: 'foo', to: 'bar'}, {from: '/[Bb]anana/', to: 'apple'}]
          }
        }
      }
    }
  }, console);
});

test('accepts transcript_filtering_config with remove_disfluencies and replacements', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'speechmatics',
      speechmaticsOptions: {
        transcription_config: {
          transcript_filtering_config: {
            remove_disfluencies: true,
            replacements: [{from: 'foo', to: 'bar'}]
          }
        }
      }
    }
  }, console);
});

test('rejects replacements entry missing "to"', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'speechmatics',
      speechmaticsOptions: {
        transcription_config: {
          transcript_filtering_config: {
            replacements: [{from: 'foo'}]
          }
        }
      }
    }
  }, console));
});

/* ---- recognizer openaiOptions ---- */
console.log('\nrecognizer openaiOptions');

test('accepts openaiOptions with local VAD knobs', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'openai',
      openaiOptions: {
        model: 'gpt-realtime-whisper',
        vadMode: 2,
        vadSilenceMs: 500,
        vadVoiceMs: 250
      }
    }
  }, console);
});

test('accepts vadMode=0 (minimum)', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {vadMode: 0}}
  }, console);
});

test('accepts vadMode=3 (maximum)', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {vadMode: 3}}
  }, console);
});

test('accepts gpt-live-transcribe keywords, delay and languages', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'openai',
      openaiOptions: {
        model: 'gpt-live-transcribe',
        keywords: ['jambonz', 'drachtio'],
        delay: 'low',
        languages: ['en', 'fr']
      }
    }
  }, console);
});

test('rejects an unsupported delay value', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {delay: 'ultra'}}
  }, console), /openaiOptions\/delay.*allowed values/);
});

test('rejects keywords as a bare string', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {keywords: 'jambonz'}}
  }, console), /openaiOptions\/keywords.*must be array/);
});

test('rejects an empty languages list', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {languages: []}}
  }, console), /openaiOptions\/languages.*fewer than 1 items/);
});

test('rejects vadMode out of range (4)', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {vadMode: 4}}
  }, console));
});

test('rejects vadMode below range (-1)', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {vadMode: -1}}
  }, console));
});

test('rejects non-integer vadSilenceMs', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {vadSilenceMs: 'soon'}}
  }, console));
});

test('rejects vadVoiceMs=0 (below minimum)', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {vadVoiceMs: 0}}
  }, console));
});

test('rejects unknown property in openaiOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'openai', openaiOptions: {bogusField: 'x'}}
  }, console));
});

/* ---- recognizer xaiOptions ---- */
console.log('\nrecognizer xaiOptions');

test('accepts xaiOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'xai',
      xaiOptions: {
        apiKey: 'my-key',
        model: 'grok-voice-transcribe-2.0',
        endpointing: 500,
        diarize: true,
        fillerWords: false,
        keyterms: ['foo', 'bar'],
        smartTurn: 0.5,
        smartTurnTimeout: 2000
      }
    }
  }, console);
});

test('rejects non-integer endpointing in xaiOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'xai', xaiOptions: {endpointing: 'soon'}}
  }, console));
});

test('rejects non-string model in xaiOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'xai', xaiOptions: {model: 2}}
  }, console));
});

test('rejects unknown property in xaiOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'xai', xaiOptions: {bogusField: 'x'}}
  }, console));
});

/* ---- recognizer modulateOptions ---- */
console.log('\nrecognizer modulateOptions');

test('accepts modulateOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'modulate',
      model: 'velma-2-stt-streaming',
      modulateOptions: {
        apiKey: 'my-key',
        endpointing: true,
        emotionSignal: true,
        accentSignal: false,
        deepfakeSignal: true,
        piiPhiTagging: false,
        modulateSttUri: 'modulate.example.com',
        modulateSttUseTls: true
      }
    }
  }, console);
});

test('rejects non-boolean endpointing in modulateOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'modulate', modulateOptions: {endpointing: 'soon'}}
  }, console));
});

test('rejects unknown property in modulateOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'modulate', modulateOptions: {customTerms: ['x']}}
  }, console));
});

/* ---- recognizer zoomOptions ---- */
console.log('\nrecognizer zoomOptions');

test('accepts zoomOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'zoom',
      language: 'en-US',
      zoomOptions: {apiKey: 'my-key', zoomSttUri: 'proxy.example.com', zoomSttUseTls: false}
    }
  }, console);
});

test('accepts zoomOptions.turn_detection in range', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'zoom', zoomOptions: {
      turn_detection: {threshold: 0.5, prefix_padding_ms: 300, silence_duration_ms: 800}
    }}
  }, console);
});

for (const [name, td] of [
  ['threshold 1.0', {threshold: 1.0}],
  ['threshold 0.1', {threshold: 0.1}],
  ['silence_duration_ms 200', {silence_duration_ms: 200}],
  ['unknown min_pause_duration_ms', {min_pause_duration_ms: 100}],
]) {
  test(`rejects zoomOptions.turn_detection ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'zoom', zoomOptions: {turn_detection: td}}
    }, console));
  });
}

test('rejects non-boolean zoomSttUseTls in zoomOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'zoom', zoomOptions: {zoomSttUseTls: 'yes'}}
  }, console));
});

test('rejects unknown property in zoomOptions', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'zoom', zoomOptions: {interim: true}}
  }, console));
});

/* ---- recognizer gradiumOptions ---- */
console.log('\nrecognizer gradiumOptions');

test('accepts gradiumOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'gradium',
      language: 'en-US',
      gradiumOptions: {
        apiKey: 'my-key', model: 'default', delayInFrames: 56, keywords: ['Gradium'], keywordBoost: 3,
        temp: 0, paddingBonus: -1.5,
        turn_detection: {threshold: 0.6, horizon: 2}, gradiumSttUri: 'proxy.example.com', gradiumSttUseTls: false
      }
    }
  }, console);
});

for (const [name, opts] of [
  ['delayInFrames 6', {delayInFrames: 6}],
  ['delayInFrames 57', {delayInFrames: 57}],
  ['temp 1.6', {temp: 1.6}],
  ['paddingBonus -5', {paddingBonus: -5}],
  ['threshold 1', {turn_detection: {threshold: 1}}],
  ['unknown turn_detection field', {turn_detection: {silence_ms: 500}}],
  ['non-array keywords', {keywords: 'Gradium'}],
  ['unknown property', {interim: true}],
]) {
  test(`rejects gradiumOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'gradium', gradiumOptions: opts}
    }, console));
  });
}

/* ---- recognizer kugelaudioOptions ---- */
console.log('\nrecognizer kugelaudioOptions');

test('accepts kugelaudioOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'kugelaudio',
      language: 'de-DE',
      kugelaudioOptions: {
        apiKey: 'my-key', model: 'kugel-ear-1', languages: ['de', 'en'], turnDetection: 'vad',
        turnDetectionLevel: 'conservative', boostedPhrases: ['jambonz'], dictionaryIds: [12], projectId: 7,
        kugelaudioSttUri: 'api.eu.kugelaudio.com', kugelaudioSttUseTls: true
      }
    }
  }, console);
});

for (const [name, opts] of [
  ['turnDetection manual', {turnDetection: 'manual'}],
  ['turnDetectionLevel fast', {turnDetectionLevel: 'fast'}],
  ['phrase over 64 chars', {boostedPhrases: ['x'.repeat(65)]}],
  ['string dictionaryIds', {dictionaryIds: ['12']}],
  ['string projectId', {projectId: 'p1'}],
  ['unknown property', {interim: true}],
]) {
  test(`rejects kugelaudioOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'kugelaudio', kugelaudioOptions: opts}
    }, console));
  });
}

/* ---- recognizer giggyOptions ---- */
console.log('\nrecognizer giggyOptions');

test('accepts giggyOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'giggy',
      language: 'en-US',
      giggyOptions: {apiKey: 'my-key', giggySttUri: 'proxy.example.com', giggySttUseTls: false}
    }
  }, console);
});

for (const [name, opts] of [
  ['non-boolean giggySttUseTls', {giggySttUseTls: 'no'}],
  ['unknown property', {endpointing: 'external'}],
]) {
  test(`rejects giggyOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'giggy', giggyOptions: opts}
    }, console));
  });
}

/* ---- recognizer mistralOptions ---- */
console.log('\nrecognizer mistralOptions');

test('accepts mistralOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'mistral',
      language: 'en-US',
      mistralOptions: {
        apiKey: 'my-key', model: 'voxtral-mini-transcribe-realtime-3', streamingDelayMs: 480,
        contextBias: ['Northwind', 'Alder Creek Design'], verbatim: true,
        turnDetection: {startThreshold: 0.5, eagerEndThreshold: 0.4, endThreshold: 0.33, minSilenceMs: 300,
          endTimeoutMs: 2500},
        mistralSttUri: 'proxy.example.com'
      }
    }
  }, console);
});

test('accepts mistralOptions diarize with speakerReferences and the 2400ms delay', () => {
  validateVerb('transcribe', {
    transcriptionHook: '/t',
    recognizer: {
      vendor: 'mistral',
      mistralOptions: {diarize: true, streamingDelayMs: 2400, speakerReferences: [{speaker_id: 'agent'}]}
    }
  }, console);
});

for (const [name, opts] of [
  ['streamingDelayMs 79', {streamingDelayMs: 79}],
  ['streamingDelayMs 1500', {streamingDelayMs: 1500}],
  ['startThreshold 1.5', {turnDetection: {startThreshold: 1.5}}],
  ['unknown turnDetection field', {turnDetection: {threshold: 0.5}}],
  ['non-array contextBias', {contextBias: 'Northwind'}],
  ['9 speakerReferences', {speakerReferences: Array(9).fill({})}],
  ['unknown property', {interim: true}],
]) {
  test(`rejects mistralOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'mistral', mistralOptions: opts}
    }, console));
  });
}

/* ---- recognizer paxaOptions ---- */
console.log('\nrecognizer paxaOptions');

test('accepts paxaOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'paxa',
      language: 'th-TH',
      paxaOptions: {style: 'clean', convention: 'written', timestamps: true}
    }
  }, console);
});

for (const [name, opts] of [
  ['bad style', {style: 'tidy'}],
  ['bad convention', {convention: 'formal'}],
  ['non-boolean timestamps', {timestamps: 'word'}],
  ['unknown property', {apiKey: 'k'}],
]) {
  test(`rejects paxaOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'paxa', paxaOptions: opts}
    }, console));
  });
}

/* ---- recognizer inworldOptions ---- */
console.log('\nrecognizer inworldOptions');

test('accepts inworldOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'inworld',
      language: 'en-US',
      hints: ['jambonz'],
      inworldOptions: {
        prompts: ['Inworld', 'jambonz'],
        includeWordTimestamps: true,
        enableSpeakerDiarization: true,
        endOfTurnConfidenceThreshold: 0.5,
        minEndOfTurnSilenceWhenConfident: 200,
        maxTurnSilence: 1500,
        vadThreshold: 0.3,
        inactivityTimeoutSeconds: 30,
        enableVoiceProfile: true,
        voiceProfileTopN: 3
      }
    }
  }, console);
});

for (const [name, opts] of [
  ['non-array prompts', {prompts: 'jambonz'}],
  ['too many prompts', {prompts: Array.from({length: 101}, (_, i) => `term${i}`)}],
  ['threshold above 1', {endOfTurnConfidenceThreshold: 1.5}],
  ['silence below 20', {minEndOfTurnSilenceWhenConfident: 10}],
  ['max silence above 5000', {maxTurnSilence: 6000}],
  ['vadThreshold 0', {vadThreshold: 0}],
  ['inactivity timeout 0', {inactivityTimeoutSeconds: 0}],
  ['voiceProfileTopN 0', {voiceProfileTopN: 0}],
  ['non-boolean diarization', {enableSpeakerDiarization: 'yes'}],
  ['unknown property', {apiKey: 'k'}],
]) {
  test(`rejects inworldOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'inworld', inworldOptions: opts}
    }, console));
  });
}

/* ---- recognizer sarvamOptions ---- */
console.log('\nrecognizer sarvamOptions');

test('accepts sarvamOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'sarvam',
      language: 'hi-IN',
      sarvamOptions: {
        model: 'saaras:v4',
        language: 'auto',
        streamType: 'fast',
        mode: 'codemix',
        endpointing: 'vad',
        threshold: 0.5,
        prefixPaddingMs: 200,
        silenceDurationMs: 400,
        minSpeechDurationMs: 100,
        returnTimestamps: true,
        prompt: 'banking support call',
        keyterms: ['UPI', 'NEFT']
      }
    }
  }, console);
});

for (const [name, opts] of [
  ['bad streamType', {streamType: 'slow'}],
  ['bad mode', {mode: 'summarize'}],
  ['bad endpointing', {endpointing: 'auto'}],
  ['threshold above 1', {threshold: 1.5}],
  ['negative silenceDurationMs', {silenceDurationMs: -1}],
  ['non-integer prefixPaddingMs', {prefixPaddingMs: 1.5}],
  ['too many keyterms', {keyterms: Array.from({length: 51}, (_, i) => `t${i}`)}],
  ['keyterm too long', {keyterms: ['x'.repeat(65)]}],
  ['unknown property', {apiKey: 'k'}],
]) {
  test(`rejects sarvamOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'sarvam', sarvamOptions: opts}
    }, console));
  });
}

/* ---- recognizer smallestaiOptions ---- */
console.log('\nrecognizer smallestaiOptions');

test('accepts smallestaiOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'smallestai',
      language: 'en-US',
      model: 'pulse',
      smallestaiOptions: {
        language: 'north_indic',
        wordTimestamps: true,
        diarize: false,
        vadEvents: true,
        endpointing: true,
        eouTimeoutMs: 800,
        format: true,
        punctuate: true,
        capitalize: true,
        itnNormalize: false,
        noFormatDelay: true,
        finalizeOnWords: true,
        maxWords: 50,
        redactPii: true,
        redactPci: true,
        sentenceTimestamps: false,
        emotionDetection: true,
        genderDetection: false,
        keywords: ['jambonz', 'drachtio:5'],
        timeout: 3600,
        expireContent: '7d',
        externalSessionId: 'call-123'
      }
    }
  }, console);
});

test('accepts smallestai synthesizer', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {vendor: 'smallestai', language: 'en-US', voice: 'kaitlyn'}
  }, console);
});

for (const [name, opts] of [
  ['eouTimeoutMs below range', {eouTimeoutMs: 50}],
  ['eouTimeoutMs above range', {eouTimeoutMs: 20000}],
  ['maxWords zero', {maxWords: 0}],
  ['timeout above range', {timeout: 10801}],
  ['non-boolean diarize', {diarize: 'yes'}],
  ['keywords not an array', {keywords: 'jambonz'}],
  ['too many keywords', {keywords: Array.from({length: 101}, (_, i) => `k${i}`)}],
  ['non-string externalSessionId', {externalSessionId: 123}],
  ['unknown property', {apiKey: 'k'}],
]) {
  test(`rejects smallestaiOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'smallestai', smallestaiOptions: opts}
    }, console));
  });
}

/* ---- recognizer azureopenaiOptions ---- */
console.log('\nrecognizer azureopenaiOptions');

test('accepts azureopenaiOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'azureopenai',
      language: 'en-US',
      azureopenaiOptions: {
        apiKey: 'k',
        deployment: 'my-live-transcribe',
        model: 'gpt-live-transcribe',
        prompt: 'telephony',
        languages: ['en', 'fr'],
        keywords: ['jambonz', 'drachtio'],
        delay: 'low',
        input_audio_noise_reduction: 'near_field',
        vadMode: 2,
        vadSilenceMs: 500,
        vadVoiceMs: 250
      }
    }
  }, console);
});

test('accepts azureopenaiOptions server turn detection', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'azureopenai',
      azureopenaiOptions: {
        model: 'gpt-4o-transcribe',
        turn_detection: {type: 'semantic_vad', eagerness: 'high', threshold: 0.5, prefix_padding_ms: 300, silence_duration_ms: 500}
      }
    }
  }, console);
});

test('accepts azureopenaiOptions server_vad idle_timeout_ms', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'azureopenai',
      azureopenaiOptions: {
        model: 'gpt-4o-transcribe',
        turn_detection: {type: 'server_vad', silence_duration_ms: 500, idle_timeout_ms: 5000}
      }
    }
  }, console);
});

test('accepts azureopenai synthesizer', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {vendor: 'azureopenai', language: 'en-US', voice: 'alloy', options: {model_id: 'gpt-4o-mini-tts', speed: 1.2}}
  }, console);
});

for (const [name, opts] of [
  ['unknown model family', {model: 'gpt-4o'}],
  ['unsupported delay', {delay: 'ultra'}],
  ['keywords not an array', {keywords: 'jambonz'}],
  ['empty languages', {languages: []}],
  ['bad noise reduction', {input_audio_noise_reduction: 'mid_field'}],
  ['turn_detection without type', {turn_detection: {threshold: 0.5}}],
  ['vadMode out of range', {vadMode: 4}],
  ['vadSilenceMs zero', {vadSilenceMs: 0}],
  ['unknown property', {promptTemplates: {}}],
]) {
  test(`rejects azureopenaiOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'azureopenai', azureopenaiOptions: opts}
    }, console));
  });
}

/* ---- recognizer gnaniOptions ---- */
console.log('\nrecognizer gnaniOptions');

test('accepts gnaniOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'gnani',
      language: 'hi-IN',
      model: 'prisma-v3.0',
      gnaniOptions: {
        format: 'codemix',
        itnNativeNumerals: false,
        enableSubstitution: true,
        substitutionMap: [{patterns: ['jam bones'], replacement: 'jambonz'}],
        biasList: ['jambonz'],
        biasScore: 1.5,
        keyterms: ['jambonz', 'drachtio'],
        topic: 'banking support',
        previousText: 'hello',
        speakerNames: ['agent', 'caller'],
        idleTimeoutSec: 300,
        requestId: 'req-1',
        vadThreshold: 0.6,
        minSilenceMs: 400,
        minSpeechMs: 150,
        minSegmentMs: 200,
        maxSpeechS: 30
      }
    }
  }, console);
});

test('accepts gnani synthesizer', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {vendor: 'gnani', language: 'en-IN', voice: 'Kaveri', options: {model_id: 'timbre-v2.5', speed: 'fast'}}
  }, console);
});

for (const [name, opts] of [
  ['unknown format', {format: 'clean'}],
  ['biasScore not in enum', {biasScore: 0.7}],
  ['too many speakerNames', {speakerNames: ['a', 'b', 'c', 'd', 'e']}],
  ['substitution without replacement', {substitutionMap: [{patterns: ['x']}]}],
  ['substitution with empty patterns', {substitutionMap: [{patterns: [], replacement: 'y'}]}],
  ['idleTimeoutSec out of range', {idleTimeoutSec: 901}],
  ['vadThreshold above 1', {vadThreshold: 1.5}],
  ['minSilenceMs below minimum', {minSilenceMs: 50}],
  ['maxSpeechS below minimum', {maxSpeechS: 2}],
  ['itnNativeNumerals not boolean', {itnNativeNumerals: 'true'}],
  ['unknown property', {apiUri: 'api.vachana.ai'}],
]) {
  test(`rejects gnaniOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'gnani', gnaniOptions: opts}
    }, console));
  });
}

/* ---- recognizer metaOptions ---- */
console.log('\nrecognizer metaOptions');

test('accepts metaOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'meta',
      language: 'en-US',
      model: 'muse-voice-transcribe-1.0',
      metaOptions: {
        mode: 'DIARIZATION',
        partialMode: 'DELTA',
        emitAudioProgress: false,
        keywords: ['jambonz', 'drachtio'],
        languageBias: ['English', 'Spanish'],
        sessionId: 'sess-1'
      }
    }
  }, console);
});

for (const [name, opts] of [
  ['PUSH_TO_TALK mode', {mode: 'PUSH_TO_TALK'}],
  ['unknown partialMode', {partialMode: 'FULL'}],
  ['emitAudioProgress not boolean', {emitAudioProgress: 'true'}],
  ['keywords not array', {keywords: 'jambonz'}],
  ['languageBias with non-string', {languageBias: [1]}],
  ['unknown property', {apiUri: 'api.meta.ai'}],
]) {
  test(`rejects metaOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'meta', metaOptions: opts}
    }, console));
  });
}

/* ---- synthesizer minimax ---- */
console.log('\nsynthesizer minimax');

test('accepts minimax synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'minimax',
      language: 'en-US',
      voice: 'English_expressive_narrator',
      options: {
        model_id: 'speech-2.8-turbo',
        speed: 1.1,
        pitch: 0,
        emotion: 'happy',
        language_boost: 'English',
        voice_modify: {pitch: 10, intensity: -5, timbre: 0},
        timbre_weights: [{voice_id: 'English_expressive_narrator', weight: 1}]
      }
    }
  }, console);
});

/* ---- synthesizer neuphonic ---- */
console.log('\nsynthesizer neuphonic');

test('accepts neuphonic synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'neuphonic',
      language: 'en-US',
      voice: 'eeb488b8-d532-4235-aa57-f070cfc44750',
      options: {
        language: 'en',
        speed: 1.0,
        temperature: 0.5,
        ipa_key: 'es-castilian'
      }
    }
  }, console);
});

/* ---- synthesizer camb ---- */
console.log('\nsynthesizer camb');

test('accepts camb synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'camb',
      language: 'en-US',
      voice: '147320',
      options: {
        language: 'en-us',
        model_id: 'mars-flash',
        speaking_rate: 1.0,
        word_timestamps: true,
        inference_steps: 50,
        stability: 0.5,
        temperature: 0.7,
        acoustic_quality_boost: true
      }
    }
  }, console);
});

/* ---- synthesizer respeecher ---- */
console.log('\nsynthesizer respeecher');

test('accepts respeecher synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'respeecher',
      language: 'en-US',
      voice: 'samantha',
      options: {
        model_id: 'en-rt',
        seed: 42,
        temperature: 0.7,
        top_k: 40,
        top_p: 0.9,
        min_p: 0.05,
        presence_penalty: 0.1,
        repetition_penalty: 1.1,
        frequency_penalty: 0.1,
        api_uri: 'api.respeecher.com'
      }
    }
  }, console);
});

/* ---- synthesizer simplismart ---- */
console.log('\nsynthesizer simplismart');

test('accepts simplismart synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'simplismart',
      language: 'en-US',
      voice: 'tara',
      options: {
        model_id: 'canopylabs/orpheus-3b-0.1-ft',
        temperature: 0.7,
        top_p: 0.9,
        repetition_penalty: 1.5,
        max_tokens: 1000,
        api_uri: 'api.simplismart.live'
      }
    }
  }, console);
});

test('accepts simplismart qwen synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'simplismart',
      language: 'en-US',
      voice: 'Chelsie',
      options: {
        model_id: 'qwen-tts',
        language: 'English',
        leading_silence: true
      }
    }
  }, console);
});

/* ---- synthesizer spitch ---- */
console.log('\nsynthesizer spitch');

test('accepts spitch synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'spitch',
      language: 'yo-NG',
      voice: 'sade',
      options: {
        speed: 1.1,
        api_uri: 'api.spitch.app'
      }
    }
  }, console);
});

/* ---- synthesizer phonic ---- */
console.log('\nsynthesizer phonic');

test('accepts phonic synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'phonic',
      language: 'de-DE',
      voice: 'grant',
      options: {
        model_id: 'merritt',
        speed: 1.1,
        api_uri: 'api.phonic.ai'
      }
    }
  }, console);
});

/* ---- synthesizer kokoro ---- */
console.log('\nsynthesizer kokoro');

test('accepts kokoro synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'kokoro',
      language: 'en-US',
      voice: 'af_heart',
      options: {
        speed: 1.1,
        lang_code: 'a',
        volume_multiplier: 1.2,
        normalization_options: {normalize: true},
        voice_aliases: {narrator: 'af_bella'}
      }
    }
  }, console);
});

/* ---- synthesizer phonon ---- */
console.log('\nsynthesizer phonon');

test('accepts phonon synthesizer', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'phonon',
      language: 'en-US',
      voice: 'Harper'
    }
  }, console);
});

/* ---- synthesizer vakyam ---- */
console.log('\nsynthesizer vakyam');

test('accepts vakyam synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'vakyam',
      language: 'hi-IN',
      voice: 'Archana',
      options: {
        model_id: 'raaga-v1',
        speed: 1.2,
        language: 'hi-IN',
        api_uri: 'api.vakyam.ai'
      }
    }
  }, console);
});

/* ---- synthesizer groq ---- */
console.log('\nsynthesizer groq');

test('accepts groq synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'groq',
      language: 'en-US',
      voice: 'autumn',
      options: {
        model_id: 'canopylabs/orpheus-v1-english',
        speed: 1.2,
        sample_rate: 24000
      }
    }
  }, console);
});

/* ---- synthesizer hume ---- */
console.log('\nsynthesizer hume');

test('accepts hume synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'hume',
      language: 'en-US',
      voice: 'Ava Song',
      options: {
        model_id: '2',
        voice_provider: 'HUME_AI',
        description: 'calm and warm',
        speed: 1.1,
        trailing_silence: 0.5,
        instant_mode: true,
        temperature: 0.7,
        split_utterances: false
      }
    }
  }, console);
});

/* ---- synthesizer speechmatics ---- */
console.log('\nsynthesizer speechmatics');

test('accepts speechmatics synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'speechmatics',
      language: 'en-GB',
      voice: 'sarah',
      options: {
        sm_app: 'my-app',
        api_uri: 'preview.tts.speechmatics.com'
      }
    }
  }, console);
});

/* ---- synthesizer soniox ---- */
console.log('\nsynthesizer soniox');

test('accepts soniox synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'soniox',
      language: 'es-ES',
      voice: 'Lucia',
      options: {
        model_id: 'tts-rt-v2',
        speed: 1.2,
        reduce_silence: true,
        client_reference_id: 'ref-123'
      }
    }
  }, console);
});

/* ---- synthesizer bland ---- */
console.log('\nsynthesizer bland');

test('accepts bland synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'bland',
      language: 'en-US',
      voice: '2f9fdbc7-4bf2-4792-8a18-21ce3c93978f',
      options: {
        expressiveness: 0.6,
        stability: 0.8,
        api_uri: 'api.bland.ai'
      }
    }
  }, console);
});

/* ---- synthesizer asyncai ---- */
console.log('\nsynthesizer asyncai');

test('accepts asyncai synthesizer with options', () => {
  validateVerb('say', {
    text: 'hello',
    synthesizer: {
      vendor: 'asyncai',
      language: 'en-US',
      voice: 'e0f39dc4-f691-4e78-bba5-5c636692cc04',
      options: {
        model_id: 'async_flash_v1.0',
        language: 'en',
        speed_control: 1.2,
        stability: 50
      }
    }
  }, console);
});

/* ---- recognizer saidwireOptions ---- */
console.log('\nrecognizer saidwireOptions');

test('accepts saidwireOptions with valid fields', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'saidwire',
      language: 'en-US',
      saidwireOptions: {
        apiKey: 'k',
        punctuate: true,
        smartFormatting: true,
        endpointing: 500,
        utteranceEndMs: 1000,
        vadEvents: true
      }
    }
  }, console);
});

test('accepts saidwireOptions endpointing false', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {vendor: 'saidwire', saidwireOptions: {endpointing: false}}
  }, console);
});

for (const [name, opts] of [
  ['endpointing below 500', {endpointing: 300}],
  ['endpointing true', {endpointing: true}],
  ['utteranceEndMs out of range', {utteranceEndMs: 20000}],
  ['unknown property', {keyterms: ['jambonz']}],
]) {
  test(`rejects saidwireOptions ${name}`, () => {
    assertThrows(() => validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'saidwire', saidwireOptions: opts}
    }, console));
  });
}

/* ---- error messages ---- */
console.log('\nerror messages');

test('error message includes full instance path', () => {
  try {
    validateVerb('gather', {
      input: ['speech'],
      actionHook: '/test',
      recognizer: {vendor: 'google', hints: [123]}
    }, console);
    throw new Error('expected validation error');
  } catch (err) {
    assert.ok(err.message.includes('/recognizer/hints/0'),
      `expected path '/recognizer/hints/0' in: ${err.message}`);
  }
});

/* ---- validate (full app) ---- */
console.log('\nvalidate (full app)');

test('validates a complete app payload', () => {
  validate(console, [
    {verb: 'answer'},
    {verb: 'say', text: 'hello'},
    {verb: 'hangup'}
  ]);
});

test('validates app with gather containing object hints', () => {
  validate(console, [
    {verb: 'answer'},
    {verb: 'gather', input: ['speech'], actionHook: '/test',
      recognizer: {vendor: 'google', hints: [{phrase: 'yes', boost: 20}]}},
    {verb: 'hangup'}
  ]);
});

/* ---- agent verb: tightened llm / llmOptions ---- */
console.log('\nagent verb — tightened llm schema');

test('accepts a well-formed agent llm block', () => {
  validateVerb('agent', {
    llm: {
      vendor: 'openai',
      model: 'gpt-4o',
      llmOptions: {
        systemPrompt: 'You are helpful.',
        maxTokens: 1024,
        temperature: 0.7,
        tools: [{name: 'lookup', description: 'x', parameters: {type: 'object'}}],
      },
    },
  }, console);
});

test('greeting is true, false, or the exact words to open with', () => {
  const llm = {vendor: 'openai', model: 'gpt-4o', llmOptions: {systemPrompt: 'You are helpful.'}};
  for (const greeting of [true, false, 'Thanks for calling Acme. How can I help?']) {
    validateVerb('agent', {llm, greeting}, console);
  }
  assertThrows(() => validateVerb('agent', {llm, greeting: 1}, console));
  assertThrows(() => validateVerb('agent', {llm, greeting: {text: 'hi'}}, console));
});

test('accepts each valid reasoningEffort value (deprecated, still accepted)', () => {
  for (const reasoningEffort of ['minimal', 'low', 'medium', 'high']) {
    validateVerb('agent', {
      llm: {
        vendor: 'google',
        model: 'gemini-3.5-flash',
        llmOptions: {reasoningEffort},
      },
    }, console);
  }
});

test('accepts reasoningEffort alongside other llmOptions', () => {
  validateVerb('agent', {
    llm: {
      vendor: 'openai',
      model: 'gpt-5',
      llmOptions: {
        systemPrompt: 'You are helpful.',
        maxTokens: 512,
        temperature: 0.5,
        reasoningEffort: 'minimal',
      },
    },
  }, console);
});

test('rejects invalid reasoningEffort value', () => {
  assertThrows(() => {
    validateVerb('agent', {
      llm: {
        vendor: 'google',
        model: 'gemini-3.5-flash',
        llmOptions: {reasoningEffort: 'extreme'},
      },
    }, console);
  }, /enum|allowed|reasoningEffort/i);
});

test('accepts vendorParams as a free-form object', () => {
  validateVerb('agent', {
    llm: {
      vendor: 'openrouter',
      model: 'meta-llama/llama-3.3-70b-instruct',
      llmOptions: {
        vendorParams: {
          provider: {sort: 'latency', data_collection: 'deny'},
          models: ['openai/gpt-4.1-mini'],
        },
      },
    },
  }, console);
});

test('rejects vendorParams of wrong type', () => {
  assertThrows(() => {
    validateVerb('agent', {
      llm: {
        vendor: 'openrouter',
        model: 'meta-llama/llama-3.3-70b-instruct',
        llmOptions: {vendorParams: 'sort=latency'},
      },
    }, console);
  }, /type|object|vendorParams/i);
});

test('accepts speak and speechCleanup', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    speak: false,
    speechCleanup: false,
  }, console);
});

test('rejects speechCleanup of wrong type', () => {
  assertThrows(() => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      speechCleanup: 'yes',
    }, console);
  }, /type|boolean|speechCleanup/i);
});

test('accepts emotion', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    emotion: {listen: 'auto', speak: true, emotions: ['happy', 'empathetic'], sounds: ['laugh'],
      minConfidence: 0.6, default: 'calm'},
  }, console);
  validateVerb('agent', {llm: {vendor: 'openai', model: 'gpt-4o'}, emotion: {}}, console);
});

test('rejects malformed emotion', () => {
  const agent = (emotion) => ({llm: {vendor: 'openai', model: 'gpt-4o'}, emotion});
  assertThrows(() => validateVerb('agent', agent({listen: 'always'}), console), /listen|enum/i);
  assertThrows(() => validateVerb('agent', agent({emotions: ['furious']}), console), /emotions|enum/i);
  assertThrows(() => validateVerb('agent', agent({minConfidence: 2}), console), /minConfidence|maximum/i);
  assertThrows(() => validateVerb('agent', agent({tone: 'x'}), console), /additional|tone/i);
});

test('rejects reasoningEffort of wrong type', () => {
  assertThrows(() => {
    validateVerb('agent', {
      llm: {
        vendor: 'google',
        model: 'gemini-3.5-flash',
        llmOptions: {reasoningEffort: 2},
      },
    }, console);
  }, /type|string|reasoningEffort/i);
});

test('accepts split vertex vendor ids', () => {
  validateVerb('agent', {
    llm: {vendor: 'vertex-gemini', model: 'gemini-2.5-flash'},
  }, console);
  validateVerb('agent', {
    llm: {vendor: 'vertex-openai', model: 'meta/llama-4-scout-17b-16e-instruct-maas'},
  }, console);
});

test('accepts azure-openai vendor id', () => {
  // For Azure, `model` is the deployment name (arbitrary user string), not the
  // underlying model id — Azure ignores the wire `model` field because the
  // deployment in the URL determines which model runs.
  validateVerb('agent', {
    llm: {vendor: 'azure-openai', model: 'prod-gpt-4o-mini'},
  }, console);
});

test('accepts groq vendor id', () => {
  validateVerb('agent', {
    llm: {vendor: 'groq', model: 'llama-3.3-70b-versatile'},
  }, console);
});

test('accepts huggingface vendor id', () => {
  // HF Providers takes canonical model ids and optional :provider / :fastest
  // suffixes that pass through to the broker.
  validateVerb('agent', {
    llm: {vendor: 'huggingface', model: 'meta-llama/Llama-3.3-70B-Instruct'},
  }, console);
});

test('accepts baseten vendor id', () => {
  // Baseten is an OpenAI-compatible alias (Model APIs). Model ids are
  // HuggingFace-style org/name strings forwarded verbatim.
  validateVerb('agent', {
    llm: {vendor: 'baseten', model: 'zai-org/GLM-4.7'},
  }, console);
  validateVerb('agent', {
    llm: {vendor: 'baseten', model: 'deepseek-ai/DeepSeek-V3.1'},
  }, console);
});

test('accepts an llm.fallback chain and fallbackTimeoutMs', () => {
  validateVerb('agent', {
    llm: {
      vendor: 'openai', model: 'gpt-4o',
      fallback: [
        {vendor: 'anthropic', model: 'claude-sonnet-4-5', label: 'backup'},
        {vendor: 'google', model: 'gemini-2.5-flash', auth: {apiKey: 'k'},
          connectOptions: {timeout: 10000}, llmOptions: {vendorParams: {thinkingConfig: {thinkingBudget: 0}}}},
      ],
      fallbackTimeoutMs: 3000,
    },
  }, console);
});

test('rejects a fallback entry without a vendor, or more than three', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', fallback: [{model: 'gpt-4o'}]},
  }, console), /vendor|required/i);
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', fallback: [{vendor: 'a'}, {vendor: 'b'}, {vendor: 'c'}, {vendor: 'd'}]},
  }, console), /must NOT have more than 3 items/);
});

test('accepts fallbackTimeoutMs alone (the application may supply the fallback) and an empty fallback', () => {
  validateVerb('agent', {llm: {vendor: 'openai', fallbackTimeoutMs: 2000}}, console);
  validateVerb('agent', {llm: {vendor: 'openai', fallback: []}}, console);
});

test('rejects main-llm-only options on a fallback entry', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', fallback: [{vendor: 'anthropic', llmOptions: {systemPrompt: 'x'}}]},
  }, console), /systemPrompt|additional/i);
});

test('accepts moonshot vendor id', () => {
  // Moonshot (Kimi) is OpenAI-compatible; reached via a baseURL override.
  validateVerb('agent', {
    llm: {vendor: 'moonshot', model: 'kimi-k2-0711-preview'},
  }, console);
});

test('accepts zai vendor id', () => {
  // Z.ai (GLM) is OpenAI-compatible; reached via a baseURL override.
  validateVerb('agent', {
    llm: {vendor: 'zai', model: 'glm-4.6'},
  }, console);
});

test('accepts an unregistered vendor id (no enum; validated at runtime by @jambonz/llm)', () => {
  validateVerb('agent', {llm: {vendor: 'nonesuch', model: 'x'}}, console);
});

test('rejects unknown llmOptions field (the original `instructions` typo case)', () => {
  assertThrows(() => {
    validateVerb('agent', {
      llm: {
        vendor: 'anthropic',
        model: 'claude-sonnet-4-5-20250929',
        llmOptions: {instructions: 'bogus'},
      },
    }, console);
  }, /additional properties|additionalProperties|instructions/i);
});

test('rejects unknown top-level llm field', () => {
  assertThrows(() => {
    validateVerb('agent', {
      llm: {
        vendor: 'openai',
        model: 'gpt-4o',
        // typo: `labl` instead of `label`
        labl: 'primary',
      },
    }, console);
  }, /additional properties|additionalProperties|labl/i);
});

test('accepts missing vendor / model (falls back to the application default LLM)', () => {
  // vendor/model are optional, like stt/tts: the server resolves them from
  // the application's configured default LLM when the verb omits them.
  validateVerb('agent', {llm: {model: 'gpt-4o'}}, console);
  validateVerb('agent', {llm: {vendor: 'openai'}}, console);
});

test('accepts an omitted llm block (falls back to the application default LLM)', () => {
  validateVerb('agent', {}, console);
  validateVerb('agent', {llm: {llmOptions: {systemPrompt: 'You are helpful.'}}}, console);
});

/* ---- Deepgram Flux Multilingual: languageHints ---- */
console.log('\nDeepgram Flux Multilingual: languageHints');

test('accepts languageHints array in deepgramOptions', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'deepgram',
      deepgramOptions: {
        model: 'flux-general-multi',
        languageHints: ['en', 'es', 'fr']
      }
    }
  }, console);
});

test('accepts empty languageHints array', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'deepgram',
      deepgramOptions: {
        model: 'flux-general-multi',
        languageHints: []
      }
    }
  }, console);
});

test('rejects non-array languageHints', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'deepgram',
      deepgramOptions: {
        languageHints: 'en'
      }
    }
  }, console));
});

test('rejects non-string items in languageHints', () => {
  assertThrows(() => validateVerb('gather', {
    input: ['speech'],
    actionHook: '/test',
    recognizer: {
      vendor: 'deepgram',
      deepgramOptions: {
        languageHints: [123]
      }
    }
  }, console));
});

/* ---- agent verb: autoLockLanguage and languageConfig ---- */
console.log('\nagent verb — autoLockLanguage and languageConfig');

test('accepts autoLockLanguage boolean true', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    autoLockLanguage: true
  }, console);
});

test('accepts autoLockLanguage boolean false', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    autoLockLanguage: false
  }, console);
});

test('accepts autoLockLanguage string "always"', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    autoLockLanguage: 'always'
  }, console);
});

test('accepts languageConfig with TTS overrides', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    autoLockLanguage: true,
    languageConfig: {
      es: {tts: {vendor: 'cartesia', voice: 'spanish-voice'}},
      fr: {tts: {vendor: 'elevenlabs', voice: 'french-voice'}}
    }
  }, console);
});

test('accepts empty languageConfig', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    autoLockLanguage: true,
    languageConfig: {}
  }, console);
});

test('rejects invalid autoLockLanguage string', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    autoLockLanguage: 'yes'
  }, console));
});

test('rejects invalid autoLockLanguage type', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    autoLockLanguage: 123
  }, console));
});

test('rejects languageConfig with unknown properties', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    languageConfig: {
      es: {tts: {voice: 'x'}, unknownProp: true}
    }
  }, console));
});

/* ---- agent verb: toolFiller ---- */
console.log('\nagent verb — toolFiller');

test('accepts toolFiller with type=audio and url', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    toolFiller: {
      type: 'audio',
      startDelaySecs: 1.5,
      url: 'https://example.com/thinking-sounds.mp3'
    }
  }, console);
});

test('accepts toolFiller with type=backchannel and style', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    toolFiller: {
      type: 'backchannel',
      startDelaySecs: 2,
      style: 'casual and friendly',
      escalationSecs: 8
    }
  }, console);
});

test('accepts toolFiller with type=backchannel minimal config', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    toolFiller: {
      type: 'backchannel'
    }
  }, console);
});

test('accepts toolFiller: false to disable', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    toolFiller: false
  }, console);
});

test('rejects toolFiller type=audio without url', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    toolFiller: {
      type: 'audio',
      startDelaySecs: 2
    }
  }, console), /url|required/i);
});

test('rejects toolFiller with invalid type', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    toolFiller: {
      type: 'invalid'
    }
  }, console), /enum|type/i);
});

test('rejects toolFiller: true (only false or config object allowed)', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    toolFiller: true
  }, console));
});

test('accepts per-tool filler override in llmOptions.tools', () => {
  validateVerb('agent', {
    llm: {
      vendor: 'openai',
      model: 'gpt-4o',
      llmOptions: {
        tools: [
          {
            name: 'fast_lookup',
            description: 'Quick database lookup',
            parameters: {type: 'object'},
            filler: false
          },
          {
            name: 'external_api',
            description: 'Slow external service',
            parameters: {type: 'object'},
            filler: {
              type: 'backchannel',
              startDelaySecs: 3,
              style: 'apologetic',
              escalationSecs: 15
            }
          }
        ]
      }
    },
    toolFiller: {
      type: 'backchannel',
      startDelaySecs: 2,
      style: 'professional'
    }
  }, console);
});

/* ---- agent verb: bargeIn strategy ---- */
console.log('\nagent verb — bargeIn strategy');

test('accepts bargeIn with interruptPrediction strategy', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    bargeIn: {enable: true, strategy: 'interruptPrediction', vendor: 'krisp', threshold: 0.6}
  }, console);
});

test('accepts bargeIn with default (vad) strategy', () => {
  validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    bargeIn: {enable: true, strategy: 'vad', minSpeechDuration: 0.3}
  }, console);
});

test('rejects bargeIn with unknown strategy', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    bargeIn: {strategy: 'asr'}
  }, console));
});

test('rejects bargeIn threshold above 1', () => {
  assertThrows(() => validateVerb('agent', {
    llm: {vendor: 'openai', model: 'gpt-4o'},
    bargeIn: {strategy: 'interruptPrediction', threshold: 1.5}
  }, console));
});

/* ---- commands: llm:tool-output ---- */
console.log('\ncommand: llm:tool-output');

test('accepts a well-formed tool-output command', () => {
  validateCommand('llm:tool-output', {
    type: 'command',
    command: 'llm:tool-output',
    tool_call_id: 'toolu_abc123',
    data: {result: 'The weather in Boston is 9.3°C.'},
  }, console);
});

test('accepts alternate data shapes (not just {result})', () => {
  validateCommand('llm:tool-output', {
    type: 'command',
    command: 'llm:tool-output',
    tool_call_id: 'x',
    data: {temperature: 9.3, unit: 'C'},
  }, console);
});

test('rejects missing tool_call_id', () => {
  assertThrows(() => {
    validateCommand('llm:tool-output', {
      type: 'command',
      command: 'llm:tool-output',
      data: {result: 'x'},
    }, console);
  }, /tool_call_id/);
});

test('rejects wrong type / command constants', () => {
  assertThrows(() => {
    validateCommand('llm:tool-output', {
      type: 'something-else',
      command: 'llm:tool-output',
      tool_call_id: 'x',
      data: {},
    }, console);
  }, /type|const|command/i);
});

test('rejects unknown top-level properties', () => {
  assertThrows(() => {
    validateCommand('llm:tool-output', {
      type: 'command',
      command: 'llm:tool-output',
      tool_call_id: 'x',
      data: {},
      extra: 'whatever',
    }, console);
  }, /additional/i);
});

/* ---- commands: dialogflow:update ---- */
console.log('\ncommand: dialogflow:update');

test('accepts event, text, dtmf and variables-only dialogflow:update', () => {
  for (const data of [{event: 'payment_approved'}, {text: 'hello'}, {dtmf: '1234#'},
    {variables: {tier: 'gold'}}, {event: 'x', variables: {a: 1}}]) {
    validateCommand('dialogflow:update', {type: 'command', command: 'dialogflow:update', data}, console);
  }
});

test('rejects empty data and more than one of event/text/dtmf', () => {
  for (const data of [{}, {event: 'a', text: 'b'}, {text: 'b', dtmf: '1'}, {event: 'a', dtmf: '1'}, {foo: 'bar'}]) {
    assertThrows(() => {
      validateCommand('dialogflow:update', {type: 'command', command: 'dialogflow:update', data}, console);
    }, /.*/);
  }
});

test('rejects unknown command name', () => {
  assertThrows(() => {
    validateCommand('no-such-command', {}, console);
  }, /invalid command/);
});

/* ================================================================
 * TRANSFER + HANDOFF — integrated from the former transfer.test.js
 *
 * The 2 stale "unknown-top-level-key-fails" tests have been REMOVED.
 * transferOptions root no longer has additionalProperties:false — it is
 * composable via allOf. The inner confirm/disposition sub-objects still
 * carry additionalProperties:false; those tests are kept intact.
 *
 * NEW: verb-level coverage via the public validateVerb API, plus
 * handoff coverage via agent + openai_s2s verbs.
 *
 * AJV bootstrap below mirrors lib/validator.js getAjv() so that
 * component and callback schemas (not reachable via validateVerb) can
 * be tested in isolation.
 * ================================================================ */

{
  const Ajv = require('ajv');
  const {readFileSync, readdirSync} = require('fs');
  const {resolve, join} = require('path');

  const schemaDir = resolve(__dirname, '..');

  function loadSchema(relativePath) {
    return JSON.parse(readFileSync(join(schemaDir, relativePath), 'utf-8'));
  }
/* ---- room (synonym for conference) ---- */
console.log('\nroom verb (conference synonym)');

test('room validates with a name (same shape as conference)', () => {
  validateVerb('room', {name: 'r1'}, console);
});

test('room requires name (inherited from conference)', () => {
  assertThrows(() => validateVerb('room', {}, console));
});

test('room accepts the full conference shape', () => {
  validateVerb('room', {
    name: 'r1', beep: true, startConferenceOnEnter: true, endConferenceOnExit: false,
    statusHook: '/room-events', statusEvents: ['say-start', 'say-done', 'play-start', 'play-done']
  }, console);
});

test('an app mixing room and conference verbs validates (exactly one oneOf match each)', () => {
  const result = validateApp([
    {verb: 'answer'},
    {verb: 'room', name: 'r1'},
    {verb: 'conference', name: 'c1'}
  ], console);
  assert.strictEqual(result.valid, true, JSON.stringify(result.errors));
});

  function discoverSchemas(subdir) {
    try {
      return readdirSync(join(schemaDir, subdir))
        .filter((f) => f.endsWith('.schema.json'))
        .map((f) => f.replace('.schema.json', ''));
    } catch {
      return [];
    }
  }

  const ajv = new Ajv({
    allErrors: false,
    strict: false,
    validateSchema: false,
    logger: false,
  });

  for (const name of discoverSchemas('components')) {
    ajv.addSchema(loadSchema(`components/${name}.schema.json`));
  }
  for (const name of discoverSchemas('callbacks')) {
    ajv.addSchema(loadSchema(`callbacks/${name}.schema.json`));
  }
  for (const name of discoverSchemas('verbs')) {
    ajv.addSchema(loadSchema(`verbs/${name}.schema.json`));
  }
  for (const name of discoverSchemas('commands')) {
    ajv.addSchema(loadSchema(`commands/${name}.schema.json`));
  }

  /**
   * Assert that a compiled AJV validate function rejects data.
   * Checks: (a) validate returns false, (b) at least one error exists,
   * (c) if errorPattern is given, at least one error message matches it.
   */
  function assertInvalid(validate, data, errorPattern) {
    const valid = validate(data);
    assert.strictEqual(valid, false,
      `expected validation to fail but it passed for: ${JSON.stringify(data)}`);
    const errors = validate.errors;
    assert.ok(errors && errors.length > 0,
      'expected at least one AJV error but validate.errors was empty/null');
    if (errorPattern) {
      const matched = errors.some((e) => errorPattern.test(e.message || ''));
      assert.ok(matched,
        `expected an error matching ${errorPattern} but got: ${errors.map((e) => e.message).join('; ')}`);
    }
  }

  /**
   * Assert that a compiled AJV validate function accepts data.
   * Checks: validate returns EXACTLY true (not just truthy).
   */
  function assertValid(validate, data) {
    const valid = validate(data);
    assert.strictEqual(valid, true,
      `expected validation to pass but it failed for: ${JSON.stringify(data)}\n` +
      `  errors: ${JSON.stringify(validate.errors)}`);
  }

  /* ---- AJV bootstrap ---- */
  console.log('\nTransfer/Handoff — AJV bootstrap: schema discovery and $id resolution');

  test('no throw during addSchema for all discovered *.schema.json files', () => {
    const fn = ajv.getSchema('https://jambonz.org/schema/components/transferOptions');
    assert.strictEqual(typeof fn, 'function',
      'expected getSchema to return a compiled validate function, got: ' + typeof fn);
  });

  test('components/transferOptions $id resolves to a compiled validator', () => {
    const fn = ajv.getSchema('https://jambonz.org/schema/components/transferOptions');
    assert.strictEqual(typeof fn, 'function',
      'getSchema("https://jambonz.org/schema/components/transferOptions") must return a function');
  });

  test('callbacks/transfer $id resolves to a compiled validator', () => {
    const fn = ajv.getSchema('https://jambonz.org/schema/callbacks/transfer');
    assert.strictEqual(typeof fn, 'function',
      'getSchema("https://jambonz.org/schema/callbacks/transfer") must return a function');
  });

  /* ---- components/transferOptions: valid objects ---- */
  console.log('\ncomponents/transferOptions — valid objects');

  const validateTransferOptions = ajv.compile({'$ref': 'https://jambonz.org/schema/components/transferOptions'});

  const VALID_TARGET = [{type: 'phone', number: '+15085551212'}];

  test('transferOptions: minimal blind transfer passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
    });
  });

  test('transferOptions: blind with blindMethod=refer passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      blindMethod: 'refer',
      target: [{type: 'phone', number: '+15085551212'}],
    });
  });

  test('transferOptions: blind with blindMethod=dial passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      blindMethod: 'dial',
      target: [{type: 'phone', number: '+15085551212'}],
    });
  });

  test('transferOptions: warm transfer with callerPresent + confirm + disposition passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'warm',
      callerPresent: true,
      target: [{type: 'phone', number: '+15085551212'}],
      confirm: {prompt: 'Press 1 to accept', digit: '1'},
      disposition: {onNoAnswer: 'return'},
    });
  });

  test('transferOptions: warm callerPresent=false passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'warm',
      callerPresent: false,
      target: [{type: 'phone', number: '+15085551212'}],
    });
  });

  test('transferOptions: sip target passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'sip', sipUri: 'sip:agent@pbx.example.com'}],
    });
  });

  test('transferOptions: multiple targets pass', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [
        {type: 'phone', number: '+15085551212'},
        {type: 'sip', sipUri: 'sip:backup@pbx.example.com'},
      ],
    });
  });

  test('transferOptions: callerId string passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
      callerId: '+14155559999',
    });
  });

  test('transferOptions: timeout number passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
      timeout: 60,
    });
  });

  test('transferOptions: timeout=0 (boundary) passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
      timeout: 0,
    });
  });

  test('transferOptions: all disposition=return passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
      disposition: {onNoAnswer: 'return', onBusy: 'return', onDecline: 'return', onFailure: 'return'},
    });
  });

  test('transferOptions: all disposition=voicemail WITH voicemailUrl passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
      disposition: {
        onNoAnswer: 'voicemail', onBusy: 'voicemail', onDecline: 'voicemail', onFailure: 'voicemail',
        voicemailUrl: 'https://vm.example.com/leave-message',
      },
    });
  });

  /* Documents the composable design: root additionalProperties removed so that
   * allOf composition by transfer verb and handoff component works cleanly.
   * An unknown top-level key on transferOptions in isolation now PASSES. */
  test('transferOptions: unknown top-level key now PASSES (root additionalProperties removed for composability)', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+1'}],
      foo: 1,
    });
  });

  test('transferOptions: unknown top-level key "transferType" now PASSES (root additionalProperties removed)', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind',
      target: [{type: 'phone', number: '+1'}],
      transferType: 'cold',
    });
  });

  /* ---- components/transferOptions: required fields ---- */
  console.log('\ncomponents/transferOptions — required fields');

  test('transferOptions: missing mode fails', () => {
    assertInvalid(validateTransferOptions,
      {target: [{type: 'phone', number: '+15085551212'}]},
      /required/i);
  });

  test('transferOptions: missing target fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind'},
      /required/i);
  });

  test('transferOptions: both mode and target missing fails', () => {
    assertInvalid(validateTransferOptions, {}, /required/i);
  });

  /* ---- components/transferOptions: enum violations ---- */
  console.log('\ncomponents/transferOptions — enum violations');

  test('transferOptions: mode=transfer (invalid enum) fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'transfer', target: [{type: 'phone', number: '+1'}]},
      /allowed values|enum/i);
  });

  test('transferOptions: mode=null fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: null, target: [{type: 'phone', number: '+1'}]},
      /string|type|enum/i);
  });

  test('transferOptions: blindMethod=fax (invalid enum) fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], blindMethod: 'fax'},
      /allowed values|enum/i);
  });

  test('transferOptions: disposition.onNoAnswer=forward fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], disposition: {onNoAnswer: 'forward'}},
      /allowed values|enum/i);
  });

  test('transferOptions: disposition.onBusy=bounce fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], disposition: {onBusy: 'bounce'}},
      /allowed values|enum/i);
  });

  test('transferOptions: disposition.onDecline=retry fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], disposition: {onDecline: 'retry'}},
      /allowed values|enum/i);
  });

  test('transferOptions: disposition.onFailure=ignore fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], disposition: {onFailure: 'ignore'}},
      /allowed values|enum/i);
  });

  /* ---- components/transferOptions: type violations ---- */
  console.log('\ncomponents/transferOptions — type violations');

  test('transferOptions: timeout as string fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], timeout: '30'},
      /number|type/i);
  });

  test('transferOptions: timeout as boolean fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], timeout: true},
      /number|type/i);
  });

  test('transferOptions: callerPresent as string fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'warm', target: [{type: 'phone', number: '+1'}], callerPresent: 'yes'},
      /boolean|type/i);
  });

  test('transferOptions: callerId as number fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], callerId: 15085551212},
      /string|type/i);
  });

  /* ---- components/transferOptions: inner additionalProperties:false still enforced ---- */
  console.log('\ncomponents/transferOptions — inner additionalProperties:false (confirm + disposition)');

  test('transferOptions: disposition unknown key fails (inner additionalProperties:false)', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: [{type: 'phone', number: '+1'}], disposition: {onNoAnswer: 'return', badKey: 'x'}},
      /additional properties/i);
  });

  /* ---- components/transferOptions: target array ---- */
  console.log('\ncomponents/transferOptions — target array constraints');

  test('transferOptions: empty target array fails (minItems:1)', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: []},
      /fewer than 1|minItems/i);
  });

  test('transferOptions: target as string fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: 'phone:+15085551212'},
      /array|type/i);
  });

  test('transferOptions: target as null fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: null},
      /array|type/i);
  });

  /* ---- components/transferOptions: confirm sub-object ---- */
  console.log('\ncomponents/transferOptions — confirm sub-object');

  test('transferOptions: confirm missing digit fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'warm', target: [{type: 'phone', number: '+1'}], confirm: {prompt: 'Press 1'}},
      /required/i);
  });

  test('transferOptions: confirm missing prompt fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'warm', target: [{type: 'phone', number: '+1'}], confirm: {digit: '1'}},
      /required/i);
  });

  test('transferOptions: confirm unknown key fails (inner additionalProperties:false)', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'warm', target: [{type: 'phone', number: '+1'}], confirm: {prompt: 'p', digit: '1', extra: 'x'}},
      /additional properties/i);
  });

  test('transferOptions: confirm with prompt+digit passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'warm',
      target: [{type: 'phone', number: '+15085551212'}],
      confirm: {prompt: 'Press 1 to accept this call', digit: '1'},
    });
  });

  /* ---- components/transferOptions: conditional voicemailUrl ---- */
  console.log('\ncomponents/transferOptions — conditional voicemailUrl');

  test('transferOptions: onNoAnswer=voicemail WITHOUT voicemailUrl fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: VALID_TARGET, disposition: {onNoAnswer: 'voicemail'}},
      /required/i);
  });

  test('transferOptions: onNoAnswer=voicemail WITH voicemailUrl passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind', target: VALID_TARGET,
      disposition: {onNoAnswer: 'voicemail', voicemailUrl: 'https://x/vm'},
    });
  });

  test('transferOptions: onBusy=voicemail WITHOUT voicemailUrl fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: VALID_TARGET, disposition: {onBusy: 'voicemail'}},
      /required/i);
  });

  test('transferOptions: onBusy=voicemail WITH voicemailUrl passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind', target: VALID_TARGET,
      disposition: {onBusy: 'voicemail', voicemailUrl: 'https://x/vm'},
    });
  });

  test('transferOptions: onDecline=voicemail WITHOUT voicemailUrl fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: VALID_TARGET, disposition: {onDecline: 'voicemail'}},
      /required/i);
  });

  test('transferOptions: onDecline=voicemail WITH voicemailUrl passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind', target: VALID_TARGET,
      disposition: {onDecline: 'voicemail', voicemailUrl: 'https://x/vm'},
    });
  });

  test('transferOptions: onFailure=voicemail WITHOUT voicemailUrl fails', () => {
    assertInvalid(validateTransferOptions,
      {mode: 'blind', target: VALID_TARGET, disposition: {onFailure: 'voicemail'}},
      /required/i);
  });

  test('transferOptions: onFailure=voicemail WITH voicemailUrl passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind', target: VALID_TARGET,
      disposition: {onFailure: 'voicemail', voicemailUrl: 'https://x/vm'},
    });
  });

  test('transferOptions: all four=return WITHOUT voicemailUrl passes', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind', target: VALID_TARGET,
      disposition: {onNoAnswer: 'return', onBusy: 'return', onDecline: 'return', onFailure: 'return'},
    });
  });

  test('transferOptions: voicemailUrl present but no outcome=voicemail passes (url is additive)', () => {
    assertValid(validateTransferOptions, {
      mode: 'blind', target: VALID_TARGET,
      disposition: {onNoAnswer: 'hangup', voicemailUrl: 'https://x/vm'},
    });
  });

  /* ================================================================
   * verb transfer — via public validateVerb
   * ================================================================ */
  console.log('\nverb transfer — via public validateVerb');

  test('transfer verb: minimal blind passes', () => {
    validateVerb('transfer', {
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
    }, console);
  });

  test('transfer verb: warm with callerPresent + brief passes', () => {
    validateVerb('transfer', {
      mode: 'warm',
      callerPresent: true,
      target: [{type: 'phone', number: '+15085551212'}],
      brief: {text: 'Caller is Jane, order 4471'},
    }, console);
  });

  test('transfer verb: explicit verb property in data still passes', () => {
    validateVerb('transfer', {
      verb: 'transfer',
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
    }, console);
  });

  test('transfer verb: missing target THROWS', () => {
    assertThrows(
      () => validateVerb('transfer', {mode: 'blind'}, console),
      /target|required/i
    );
  });

  test('transfer verb: missing mode THROWS', () => {
    assertThrows(
      () => validateVerb('transfer', {target: [{type: 'phone', number: '+15085551212'}]}, console),
      /mode|required/i
    );
  });

  test('transfer verb: bad mode enum THROWS', () => {
    assertThrows(
      () => validateVerb('transfer', {mode: 'invalid', target: [{type: 'phone', number: '+15085551212'}]}, console),
      /enum|allowed/i
    );
  });

  test('transfer verb: brief missing text THROWS (required)', () => {
    assertThrows(
      () => validateVerb('transfer', {mode: 'warm', target: VALID_TARGET, brief: {}}, console),
      /text|required/i
    );
  });

  test('transfer verb: brief extra key THROWS (brief.additionalProperties:false)', () => {
    assertThrows(
      () => validateVerb('transfer', {
        mode: 'warm', target: VALID_TARGET, brief: {text: 'x', extra: 1},
      }, console),
      /additional properties|additionalProperties/i
    );
  });

  test('transfer verb: disposition.onBusy=voicemail without voicemailUrl THROWS', () => {
    assertThrows(
      () => validateVerb('transfer', {
        mode: 'blind', target: VALID_TARGET,
        disposition: {onBusy: 'voicemail'},
      }, console),
      /voicemailUrl|required/i
    );
  });

  test('transfer verb: disposition.onBusy=voicemail WITH voicemailUrl passes', () => {
    validateVerb('transfer', {
      mode: 'blind', target: VALID_TARGET,
      disposition: {onBusy: 'voicemail', voicemailUrl: 'https://vm.example.com/leave'},
    }, console);
  });

  test('transfer verb: empty target array THROWS', () => {
    assertThrows(
      () => validateVerb('transfer', {mode: 'blind', target: []}, console),
      /minItems|fewer than 1/i
    );
  });

  test('transfer verb: id string field passes', () => {
    validateVerb('transfer', {
      id: 'xfr-001',
      mode: 'blind',
      target: [{type: 'phone', number: '+15085551212'}],
    }, console);
  });

  /* ================================================================
   * agent verb handoff — via public validateVerb
   * ================================================================ */
  console.log('\nagent verb — handoff property');

  test('agent: handoff warm transfer passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      handoff: {mode: 'warm', target: [{type: 'phone', number: '+15085551212'}]},
    }, console);
  });

  test('agent: handoff blind transfer passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      handoff: {mode: 'blind', target: [{type: 'phone', number: '+15085551212'}]},
    }, console);
  });

  test('agent: handoff brief=auto passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      handoff: {mode: 'blind', target: VALID_TARGET, brief: 'auto'},
    }, console);
  });

  test('agent: handoff brief=none passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      handoff: {mode: 'blind', target: VALID_TARGET, brief: 'none'},
    }, console);
  });

  test('agent: handoff brief={template:...} passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      handoff: {mode: 'blind', target: VALID_TARGET, brief: {template: 'Summarize the issue'}},
    }, console);
  });

  test('agent: handoff brief=sometimes THROWS (not in enum)', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        handoff: {mode: 'blind', target: VALID_TARGET, brief: 'sometimes'},
      }, console),
      /enum|allowed|brief/i
    );
  });

  test('agent: handoff brief={template:1} THROWS (template must be string)', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        handoff: {mode: 'blind', target: VALID_TARGET, brief: {template: 1}},
      }, console),
      /string|type/i
    );
  });

  test('agent: handoff brief={notTemplate:"x"} THROWS (additionalProperties:false on brief object)', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        handoff: {mode: 'blind', target: VALID_TARGET, brief: {notTemplate: 'x'}},
      }, console),
      /additional properties|additionalProperties|template|required/i
    );
  });

  test('agent: handoff with toolName + toolDescription strings passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      handoff: {
        mode: 'warm',
        target: VALID_TARGET,
        toolName: 'escalate_to_human',
        toolDescription: 'Transfers the call to a human agent',
      },
    }, console);
  });

  test('agent: handoff missing target THROWS', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        handoff: {mode: 'warm'},
      }, console),
      /target|required/i
    );
  });

  test('agent: handoff missing mode THROWS', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        handoff: {target: VALID_TARGET},
      }, console),
      /mode|required/i
    );
  });

  /* ----------------------------------------------------------------
   * agent verb hangup — built-in hangup tool config
   * -------------------------------------------------------------- */
  console.log('\nagent verb — hangup property');

  test('agent: empty hangup object passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      hangup: {},
    }, console);
  });

  test('agent: hangup with reason default passes', () => {
    validateVerb('agent', {
      llm: {vendor: 'openai', model: 'gpt-4o'},
      hangup: {reason: 'agent ended the call'},
    }, console);
  });

  test('agent: hangup with unknown property THROWS (additionalProperties:false)', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        hangup: {toolName: 'end_call'},
      }, console),
      /additional|properties|toolName/i
    );
  });

  test('agent: hangup with non-string reason THROWS', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        hangup: {reason: 1},
      }, console),
      /string|reason/i
    );
  });

  test('agent: hangup as boolean THROWS (must be object)', () => {
    assertThrows(
      () => validateVerb('agent', {
        llm: {vendor: 'openai', model: 'gpt-4o'},
        hangup: true,
      }, console),
      /object|type/i
    );
  });

  /* ================================================================
   * openai_s2s + llm verbs — handoff propagated via llm-base $ref
   *
   * validateVerb looks up the schema by the exact verb name passed —
   * it does NOT normalize aliases. The openai_s2s schema extends
   * llm-base which declares `handoff` via $ref handoff. The llm verb
   * schema also extends llm-base.
   *
   * Note: openai_s2s requires `llmOptions` to be present.
   * ================================================================ */
  console.log('\nopenai_s2s + llm verbs — handoff propagated via llm-base');

  test('openai_s2s: handoff warm transfer passes (llm-base propagation)', () => {
    validateVerb('openai_s2s', {
      model: 'gpt-4o-realtime',
      llmOptions: {messages: [{role: 'system', content: 'You are helpful.'}]},
      handoff: {mode: 'warm', target: [{type: 'phone', number: '+15085551212'}]},
    }, console);
  });

  test('openai_s2s: handoff blind transfer passes', () => {
    validateVerb('openai_s2s', {
      model: 'gpt-4o-realtime',
      llmOptions: {},
      handoff: {mode: 'blind', target: VALID_TARGET},
    }, console);
  });

  test('openai_s2s: handoff brief=auto passes', () => {
    validateVerb('openai_s2s', {
      model: 'gpt-4o-realtime',
      llmOptions: {},
      handoff: {mode: 'blind', target: VALID_TARGET, brief: 'auto'},
    }, console);
  });

  test('llm verb: handoff warm transfer passes (llm-base propagation)', () => {
    validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      handoff: {mode: 'warm', target: VALID_TARGET},
    }, console);
  });

  test('llm verb: handoff blind transfer passes', () => {
    validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      handoff: {mode: 'blind', target: VALID_TARGET},
    }, console);
  });

  test('llm verb: handoff brief={template:...} passes', () => {
    validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      handoff: {mode: 'blind', target: VALID_TARGET, brief: {template: 'Summarize the caller issue.'}},
    }, console);
  });

  test('llm verb: empty hangup object passes (llm-base propagation)', () => {
    validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      hangup: {},
    }, console);
  });

  test('llm verb: hangup with reason default passes', () => {
    validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      hangup: {reason: 'agent ended the call'},
    }, console);
  });

  test('llm verb: hangup with unknown property THROWS', () => {
    assertThrows(() => validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      hangup: {bogus: true},
    }, console), /additional|properties|bogus/i);
  });

  /* ================================================================
   * llm-base — per-response watchdog options (feature-server #120)
   * ================================================================ */
  console.log('\nllm verb — response watchdog options');

  test('llm verb: responseTimeoutMs + cancel flags pass', () => {
    validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      responseTimeoutMs: 5000,
      cancelOnResponseTimeout: true,
      cancelOnBargeIn: true,
    }, console);
  });

  test('llm verb: responseTimeoutMs as a string fails', () => {
    assertThrows(() => validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      responseTimeoutMs: '5000',
    }, console));
  });

  test('llm verb: responseTimeoutMs < 1 fails', () => {
    assertThrows(() => validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      responseTimeoutMs: 0,
    }, console));
  });

  test('llm verb: cancelOnBargeIn as a non-boolean fails', () => {
    assertThrows(() => validateVerb('llm', {
      vendor: 'openai',
      llmOptions: {},
      cancelOnBargeIn: 'yes',
    }, console));
  });

  /* ================================================================
   * callbacks/transfer — valid and invalid payloads
   * ================================================================ */
  console.log('\ncallbacks/transfer — valid payloads');

  const validateTransferCallback = ajv.compile({'$ref': 'https://jambonz.org/schema/callbacks/transfer'});

  test('transfer callback: bridged + completed payload passes', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      transfer_result: 'bridged',
      transfer_reason: 'completed',
      dial_call_sid: 'cs-dest456',
      sip_status: 200,
    });
  });

  test('transfer callback: returned + no-answer payload passes', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      transfer_result: 'returned',
      transfer_reason: 'no-answer',
      sip_status: 408,
    });
  });

  test('transfer callback: voicemail + no-answer payload passes', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      transfer_result: 'voicemail',
      transfer_reason: 'no-answer',
    });
  });

  test('transfer callback: failed + error payload passes', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      transfer_result: 'failed',
      transfer_reason: 'error',
      sip_status: 500,
    });
  });

  test('transfer callback: payload with base fields (from+to+call_id) passes', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      from: '+14155551234',
      to: '+15085551212',
      call_id: 'sip-call-id-xyz',
      transfer_result: 'bridged',
      transfer_reason: 'completed',
      sip_status: 200,
    });
  });

  test('transfer callback: payload with only call_sid passes (no required fields)', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
    });
  });

  test('transfer callback: extra unknown field passes (additionalProperties:true)', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      transfer_result: 'bridged',
      custom_field: 'provider-specific',
    });
  });

  test('transfer callback: caller-abandoned reason passes', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      transfer_result: 'returned',
      transfer_reason: 'caller-abandoned',
    });
  });

  test('transfer callback: declined reason passes', () => {
    assertValid(validateTransferCallback, {
      call_sid: 'cs-abc123',
      transfer_result: 'returned',
      transfer_reason: 'declined',
    });
  });

  console.log('\ncallbacks/transfer — invalid payloads');

  test('transfer callback: transfer_result=nope fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', transfer_result: 'nope'},
      /allowed values|enum/i);
  });

  test('transfer callback: transfer_result=success fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', transfer_result: 'success'},
      /allowed values|enum/i);
  });

  test('transfer callback: transfer_reason=abandoned fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', transfer_result: 'bridged', transfer_reason: 'abandoned'},
      /allowed values|enum/i);
  });

  test('transfer callback: transfer_reason=timeout fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', transfer_reason: 'timeout'},
      /allowed values|enum/i);
  });

  test('transfer callback: sip_status as string fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', transfer_result: 'bridged', sip_status: '200'},
      /integer|type/i);
  });

  test('transfer callback: sip_status as float fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', transfer_result: 'bridged', sip_status: 200.5},
      /integer|type/i);
  });

  test('transfer callback: dial_call_sid as number fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', dial_call_sid: 99},
      /string|type/i);
  });

  test('transfer callback: transfer_result as null fails', () => {
    assertInvalid(validateTransferCallback,
      {call_sid: 'x', transfer_result: null},
      /string|type|enum/i);
  });
}

/* ---- dial verb: srtpEncryption ---- */
console.log('\ndial verb — srtpEncryption');

test('accepts dial with srtpEncryption=sdes', () => {
  validateVerb('dial', {
    target: [{type: 'sip', sipUri: 'sips:alice@example.com;transport=tls'}],
    srtpEncryption: 'sdes'
  }, console);
});

test('accepts dial with srtpEncryption=dtls', () => {
  validateVerb('dial', {
    target: [{type: 'sip', sipUri: 'sips:alice@example.com;transport=tls'}],
    srtpEncryption: 'dtls'
  }, console);
});

test('accepts dial without srtpEncryption (optional)', () => {
  validateVerb('dial', {
    target: [{type: 'sip', sipUri: 'sip:alice@example.com'}]
  }, console);
});

test('rejects dial with invalid srtpEncryption value', () => {
  assertThrows(() => validateVerb('dial', {
    target: [{type: 'sip', sipUri: 'sips:alice@example.com'}],
    srtpEncryption: 'aes'
  }, console), /enum|srtpEncryption/i);
});

/* ---- dial verb: codecs ---- */
console.log('\ndial verb — codecs');

test('accepts dial with a codecs list', () => {
  validateVerb('dial', {
    target: [{type: 'phone', number: '15083084809'}],
    codecs: ['G722', 'PCMU']
  }, console);
});

test('rejects dial with a non-array codecs', () => {
  assertThrows(() => validateVerb('dial', {
    target: [{type: 'phone', number: '15083084809'}],
    codecs: 'G722'
  }, console), /codecs|array/i);
});

test('rejects dial with an empty codecs list', () => {
  assertThrows(() => validateVerb('dial', {
    target: [{type: 'phone', number: '15083084809'}],
    codecs: []
  }, console), /codecs|minItems|fewer/i);
});

/* ---- rest_dial: codecs ---- */
console.log('\nrest_dial — codecs');

test('accepts rest_dial with a codecs list', () => {
  validateVerb('rest:dial', {
    from: '16175551212',
    to: {type: 'phone', number: '15083084809'},
    call_hook: {url: 'https://example.com/call', method: 'POST'},
    codecs: ['G722', 'PCMU']
  }, console);
});

test('rejects rest_dial with an empty codecs list', () => {
  assertThrows(() => validateVerb('rest:dial', {
    from: '16175551212',
    to: {type: 'phone', number: '15083084809'},
    call_hook: {url: 'https://example.com/call', method: 'POST'},
    codecs: []
  }, console), /codecs|minItems|fewer/i);
});

/* ---- gptlive_s2s (OpenAI GPT Live alpha) ---- */
console.log('\ngptlive_s2s verb');

test('gptlive_s2s validates with a client delegation', () => {
  validateVerb('gptlive_s2s', {
    model: 'gpt-live-1.1',
    auth: {apiKey: 'sk-...'},
    llmOptions: {
      session_update: {
        instructions: 'Be concise.',
        audio: {output: {voice: 'marin'}},
        delegation: {type: 'client'}
      }
    },
    actionHook: '/s2s-complete'
  }, console);
});

test('gptlive_s2s validates with a responses delegation carrying tools', () => {
  validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'},
    llmOptions: {
      session_update: {
        delegation: {
          type: 'responses',
          responses: {
            model: 'gpt-5.5',
            tools: [{type: 'function', name: 'get_weather', parameters: {type: 'object', properties: {}}}]
          }
        }
      }
    },
    toolHook: '/s2s-tool-call'
  }, console);
});

/* Verified against the alpha: the server rejects a responses delegation with no
 * nested responses object, and one without a model. */
test('gptlive_s2s requires delegation.responses when type is responses', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'},
    llmOptions: {session_update: {delegation: {type: 'responses'}}}
  }, console));
});

test('gptlive_s2s requires delegation.responses.model', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'},
    llmOptions: {session_update: {delegation: {type: 'responses', responses: {}}}}
  }, console));
});

test('gptlive_s2s client delegation needs no responses object', () => {
  validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'},
    llmOptions: {session_update: {delegation: {type: 'client'}}}
  }, console);
});

test('gptlive_s2s requires llmOptions', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {auth: {apiKey: 'sk-...'}}, console));
});

/* The three constraints the task enforces at run time must fail validation here
 * instead, so a developer sees them up front rather than as a dropped call. */
test('gptlive_s2s requires auth.apiKey', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    llmOptions: {session_update: {instructions: 'hi'}}
  }, console));
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {}, llmOptions: {session_update: {instructions: 'hi'}}
  }, console));
});

test('gptlive_s2s requires llmOptions.session_update', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'}, llmOptions: {}
  }, console));
});

test('gptlive_s2s rejects a model inside session_update (it belongs in the URL)', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'},
    llmOptions: {session_update: {model: 'gpt-live-1.1'}}
  }, console));
});

test('gptlive_s2s rejects an unknown delegation type', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'},
    llmOptions: {session_update: {delegation: {type: 'webhook'}}}
  }, console));
});

test('gptlive_s2s rejects a vendor other than gptlive', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    vendor: 'openai',
    auth: {apiKey: 'sk-...'},
    llmOptions: {session_update: {}}
  }, console), /const|vendor/i);
});

/* Review found these three shapes validated clean and then dropped the call at
 * runtime. The schema exists precisely to catch them earlier. */
test('gptlive_s2s rejects tools at delegation.tools (they belong under responses)', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {apiKey: 'sk-...'},
    llmOptions: {
      session_update: {
        delegation: {
          type: 'responses',
          responses: {model: 'gpt-5.5'},
          tools: [{type: 'function', name: 'get_weather'}]
        }
      }
    }
  }, console));
});

test('gptlive_s2s rejects handoff/hangup/mcpServers without a responses delegation', () => {
  const base = {auth: {apiKey: 'sk-...'}};
  const clientDelegation = {session_update: {delegation: {type: 'client'}}};
  const validHandoff = {mode: 'blind', target: [{type: 'user', name: 'agent@example.com'}]};
  for (const extra of [{hangup: {}}, {handoff: validHandoff}, {mcpServers: [{url: 'https://m/sse'}]}]) {
    /* a client delegation has no function-calling channel */
    assertThrows(() => validateVerb('gptlive_s2s',
      {...base, ...extra, llmOptions: clientDelegation}, console));
    /* ...and neither does an absent delegation */
    assertThrows(() => validateVerb('gptlive_s2s',
      {...base, ...extra, llmOptions: {session_update: {instructions: 'hi'}}}, console));
  }
  /* with a proper responses delegation they are all fine */
  validateVerb('gptlive_s2s', {
    ...base, hangup: {}, handoff: validHandoff, mcpServers: [{url: 'https://m/sse'}],
    llmOptions: {session_update: {delegation: {type: 'responses', responses: {model: 'gpt-5.5'}}}}
  }, console);
});

test('gptlive_s2s rejects an empty apiKey', () => {
  assertThrows(() => validateVerb('gptlive_s2s', {
    auth: {apiKey: ''},
    llmOptions: {session_update: {instructions: 'hi'}}
  }, console));
});

test('an app using gptlive_s2s validates (exactly one oneOf match)', () => {
  const result = validateApp([
    {verb: 'answer'},
    {verb: 'gptlive_s2s', auth: {apiKey: 'sk-...'}, llmOptions: {session_update: {instructions: 'hi'}}}
  ], console);
  assert.strictEqual(result.valid, true, JSON.stringify(result.errors));
});

/* ---- voicelive_s2s ---- */

const VOICELIVE_OK = {
  auth: {apiKey: '...'},
  connectOptions: {host: 'my-resource.services.ai.azure.com'},
  llmOptions: {
    session_update: {
      voice: {name: 'en-US-AvaNeural', type: 'azure-standard'},
      turn_detection: {type: 'azure_semantic_vad'}
    },
    response_create: {}
  }
};

test('voicelive_s2s accepts the flat Azure session shape', () => {
  validateVerb('voicelive_s2s', VOICELIVE_OK, console);
});

test('voicelive_s2s requires connectOptions.host', () => {
  assertThrows(() => validateVerb('voicelive_s2s', {
    ...VOICELIVE_OK, connectOptions: {}
  }, console));
  const {connectOptions, ...noConnect} = VOICELIVE_OK;
  assertThrows(() => validateVerb('voicelive_s2s', noConnect, console));
});

test('voicelive_s2s requires llmOptions', () => {
  const {llmOptions, ...noOptions} = VOICELIVE_OK;
  assertThrows(() => validateVerb('voicelive_s2s', noOptions, console));
});

/* the runtime throws on each of these, so validation must reject them too
   rather than letting the call drop at exec */
test('voicelive_s2s requires both halves of llmOptions', () => {
  assertThrows(() => validateVerb('voicelive_s2s', {...VOICELIVE_OK, llmOptions: {}}, console));
  assertThrows(() => validateVerb('voicelive_s2s',
    {...VOICELIVE_OK, llmOptions: {session_update: {}}}, console));
  assertThrows(() => validateVerb('voicelive_s2s',
    {...VOICELIVE_OK, llmOptions: {response_create: {}}}, console));
});

test('voicelive_s2s requires a credential', () => {
  const {auth, ...noAuth} = VOICELIVE_OK;
  assertThrows(() => validateVerb('voicelive_s2s', noAuth, console));
  assertThrows(() => validateVerb('voicelive_s2s', {...VOICELIVE_OK, auth: {}}, console));
  assertThrows(() => validateVerb('voicelive_s2s', {...VOICELIVE_OK, auth: {apiKey: ''}}, console));
  /* an Entra token is the documented alternative to a key */
  validateVerb('voicelive_s2s', {...VOICELIVE_OK, auth: {accessToken: 'eyJ'}}, console);
});

test('voicelive_s2s rejects a vendor other than voicelive', () => {
  assertThrows(() => validateVerb('voicelive_s2s', {...VOICELIVE_OK, vendor: 'microsoft'}, console));
});

test('an app using voicelive_s2s validates (exactly one oneOf match)', () => {
  const result = validateApp([
    {verb: 'answer'},
    {verb: 'voicelive_s2s', ...VOICELIVE_OK}
  ], console);
  assert.strictEqual(result.valid, true, JSON.stringify(result.errors));
});

/* ---- nova_s2s ---- */

const NOVA_OK = {
  auth: {accessKeyId: 'AKIA', secretAccessKey: 'secret', region: 'ap-northeast-1'},
  llmOptions: {systemPrompt: 'Be brief.', promptStart: {audioOutputConfiguration: {voiceId: 'tiffany'}}}
};

test('nova_s2s normalizes to llm with vendor nova', () => {
  const result = normalizeJambones(console, [{verb: 'nova_s2s', ...NOVA_OK}]);
  assert.strictEqual(result[0].llm.vendor, 'nova');
});

test('nova_s2s accepts IAM credentials, llmOptions optional', () => {
  validateVerb('nova_s2s', NOVA_OK, console);
  validateVerb('nova_s2s', {auth: NOVA_OK.auth}, console);
});

test('nova_s2s requires both halves of the IAM credential', () => {
  const {auth, ...noAuth} = NOVA_OK;
  assertThrows(() => validateVerb('nova_s2s', noAuth, console));
  assertThrows(() => validateVerb('nova_s2s', {...NOVA_OK, auth: {accessKeyId: 'AKIA'}}, console));
  assertThrows(() => validateVerb('nova_s2s', {...NOVA_OK, auth: {accessKeyId: 'AKIA', secretAccessKey: ''}}, console));
});

test('nova_s2s accepts speechPrompt and dtmf', () => {
  validateVerb('nova_s2s', {...NOVA_OK, llmOptions: {speechPrompt: 'x', dtmf: {enable: true, finishOnKey: '#'}}}, console);
  assertThrows(() => validateVerb('nova_s2s', {...NOVA_OK, llmOptions: {dtmf: {finishOnKey: '#'}}}, console));
});

test('nova_s2s rejects a non-string systemPrompt and another vendor', () => {
  assertThrows(() => validateVerb('nova_s2s', {...NOVA_OK, llmOptions: {systemPrompt: {}}}, console));
  assertThrows(() => validateVerb('nova_s2s', {...NOVA_OK, vendor: 'bedrock'}, console));
});

test('an app using nova_s2s validates (exactly one oneOf match)', () => {
  const result = validateApp([
    {verb: 'answer'},
    {verb: 'nova_s2s', ...NOVA_OK}
  ], console);
  assert.strictEqual(result.valid, true, JSON.stringify(result.errors));
});

/* ---- gladiaOptions ---- */
console.log('\ngladiaOptions');

test('gladiaOptions passes Gladia session fields through', () => {
  validateVerb('gather', {
    input: ['speech'],
    actionHook: '/gather',
    recognizer: {vendor: 'gladia', gladiaOptions: {
      language_config: {languages: ['en', 'fr'], code_switching: true},
      realtime_processing: {custom_vocabulary: true, custom_vocabulary_config: {vocabulary: ['jambonz']}}
    }}
  }, console);
});

/* ---- agent verb: harness engine ---- */
console.log('\nagent verb — harness engine');

const harnessVerb = (llmExtra = {}, extra = {}) => ({
  stt: {vendor: 'deepgramflux', language: 'en-US'},
  tts: {vendor: 'cartesia', voice: 'v'},
  llm: {
    vendor: 'harness',
    label: null,
    llmOptions: {tools: [{name: 'lookup', description: 'x', parameters: {type: 'object'}}]},
    harness: {
      metadata: {agent: 'a1', version: 3},
      firstChunkTimeoutMs: 4000,
      holdingPhrase: 'One moment.',
      onHarnessFailure: {say: 'Sorry.', transfer: '+15085550100'},
    },
    ...llmExtra,
  },
  turnDetection: 'stt',
  bargeIn: {enable: true},
  toolHook: '/tool',
  eventHook: '/event',
  actionHook: '/done',
  ...extra,
});

const holdVerb = (turnDetection) => ({llm: {vendor: 'openai', model: 'gpt-4o'}, turnDetection});

test('accepts turnDetection.dataEntryHold as a boolean', () => {
  for (const dataEntryHold of [true, false]) {
    validateVerb('agent', holdVerb({mode: 'jambonz', dataEntryHold}), console);
  }
});

test('rejects a non-boolean turnDetection.dataEntryHold', () => {
  validateVerb('agent', holdVerb({mode: 'jambonz'}), console);
  assertThrows(() => validateVerb('agent', holdVerb({mode: 'jambonz', dataEntryHold: 'yes'}), console), /turnDetection/);
});

test('accepts the harness verb Studio sends (label null)', () => {
  validateVerb('agent', harnessVerb(), console);
});

test('accepts a harness verb with no harness block and a string label', () => {
  validateVerb('agent', {llm: {vendor: 'harness', label: 'my-harness'}}, console);
});

test('accepts a null label for other vendors too', () => {
  validateVerb('agent', {llm: {vendor: 'openai', model: 'gpt-4o', label: null}}, console);
});

test('accepts a harness url on the verb', () => {
  validateVerb('agent', harnessVerb({harness: {url: 'wss://harness.example.com/agent'}}), console);
});

test('rejects a harness url that is not a WebSocket url', () => {
  assertThrows(() => validateVerb('agent', harnessVerb({harness: {url: 'https://harness.example.com'}}), console));
});

test('rejects a harness block on a non-harness vendor', () => {
  assertThrows(() => validateVerb('agent', {llm: {vendor: 'openai', model: 'gpt-4o', harness: {}}}, console));
});

test('rejects llmOptions other than tools with the harness', () => {
  assertThrows(() => validateVerb('agent', harnessVerb({llmOptions: {systemPrompt: 'x'}}), console));
});

test('rejects model and auth with the harness', () => {
  assertThrows(() => validateVerb('agent', harnessVerb({model: 'gpt-4o'}), console));
  assertThrows(() => validateVerb('agent', harnessVerb({auth: {apiKey: 'k'}}), console));
});

test('rejects settings the harness owns', () => {
  assertThrows(() => validateVerb('agent', harnessVerb({}, {earlyGeneration: true}), console));
  assertThrows(() => validateVerb('agent', harnessVerb({}, {speechCleanup: true}), console));
  assertThrows(() => validateVerb('agent', harnessVerb({}, {noResponseMaxPrompts: 2}), console));
  assertThrows(() => validateVerb('agent', harnessVerb({}, {mcpServers: [{url: 'https://m.example/sse'}]}), console));
  assertThrows(() => validateVerb('agent', harnessVerb({}, {toolFiller: {type: 'backchannel'}}), console));
});

test('accepts the harness with settings that still apply', () => {
  validateVerb('agent', harnessVerb({}, {
    speechCleanup: false, earlyGeneration: false, noResponseTimeout: 8, greeting: false,
    handoff: {mode: 'blind', blindMethod: 'dial', target: [{type: 'phone', number: '+15085550100'}]},
    hangup: {reason: 'done'},
  }), console);
});

test('rejects unknown harness fields and a bad firstChunkTimeoutMs', () => {
  assertThrows(() => validateVerb('agent', harnessVerb({harness: {holdPhrase: 'x'}}), console));
  assertThrows(() => validateVerb('agent', harnessVerb({harness: {firstChunkTimeoutMs: 10}}), console));
  assertThrows(() => validateVerb('agent', harnessVerb({harness: {onHarnessFailure: {hangup: true}}}), console));
});

/* ---- dialogflow: credential reference ---- */
console.log('\ndialogflow — credential reference');

test('accepts a dialogflow_ces credential reference for CES', () => {
  const v = {project: 'p', agent: 'app1', region: 'us', model: 'ces', lang: 'en-US'};
  validateVerb('dialogflow', {...v, credentials: {vendor: 'dialogflow_ces', label: 'my-ces'}}, console);
  validateVerb('dialogflow', {...v, credentials: {vendor: 'dialogflow_ces', label: null}}, console);
  validateVerb('dialogflow', {...v, credentials: {vendor: 'dialogflow_ces'}}, console);
});

/* ---- llm: credential by label ---- */
console.log('\nllm — credential by label');

test('accepts an llm verb with no auth and a label', () => {
  validateVerb('llm', {vendor: 'openai', model: 'gpt-realtime', label: 'rt',
    llmOptions: {session_update: {}, response_create: {}}}, console);
});

/* ---- rime_s2s (Rime Prism) ---- */
console.log('\nrime_s2s verb');

const RIME_OK = {
  label: 'prism',
  llmOptions: {
    session_update: {
      voice: 'aurora',
      instructions: 'You answer the phone for Juniper Cafe.',
      tools: [{type: 'function', name: 'get_hours', description: 'Hours.', parameters: {type: 'object', properties: {}},
        prism_filler: {type: 'text', text: 'One moment.'}}],
      turn_detection: {interrupt_response: true, eagerness: 'low', prism_end_of_turn_timeout_ms: 3000},
      truncation: {type: 'retention_ratio', retention_ratio: 0.9},
      prism_response_metadata: {agent: 'cafe'}
    },
    response_create: {instructions: 'Greet the caller.'}
  }
};

test('rime_s2s normalizes to llm with vendor rime', () => {
  const result = normalizeJambones(console, [{verb: 'rime_s2s', ...RIME_OK}]);
  assert.strictEqual(Object.keys(result[0])[0], 'llm');
  assert.strictEqual(result[0].llm.vendor, 'rime');
});

test('rime_s2s accepts Prism settings, a credential label or a key, and no llmOptions at all', () => {
  validateVerb('rime_s2s', RIME_OK, console);
  validateVerb('rime_s2s', {...RIME_OK, label: undefined, auth: {apiKey: 'rk'}}, console);
  validateVerb('rime_s2s', {}, console);
  validateVerb('rime_s2s', {llmOptions: {session_update: {truncation: 'disabled'}}}, console);
});

test('rime_s2s rejects session fields Prism refuses', () => {
  const su = (extra) => ({llmOptions: {session_update: {...RIME_OK.llmOptions.session_update, ...extra}}});
  assertThrows(() => validateVerb('rime_s2s', su({temperature: 0.7}), console));
  assertThrows(() => validateVerb('rime_s2s', su({voice: 'marin'}), console));
  assertThrows(() => validateVerb('rime_s2s', su({turn_detection: {type: 'server_vad'}}), console));
  assertThrows(() => validateVerb('rime_s2s', su({turn_detection: {prism_end_of_turn_timeout_ms: 500}}), console));
  assertThrows(() => validateVerb('rime_s2s', su({audio: {output: {voice: 'aurora'}}}), console));
  assertThrows(() => validateVerb('rime_s2s', su({prism_response_metadata: {prism_x: 'y'}}), console));
  assertThrows(() => validateVerb('rime_s2s', {llmOptions: {response_create: {modalities: ['audio']}}}, console));
  assertThrows(() => validateVerb('rime_s2s', {auth: {apiKey: ''}}, console));
});

test('an app using rime_s2s validates (exactly one oneOf match)', () => {
  const result = validateApp([{verb: 'answer'}, {verb: 'rime_s2s', ...RIME_OK}], console);
  assert.strictEqual(result.valid, true, JSON.stringify(result.errors));
});

/* ---- phonic_s2s (Phonic) ---- */
console.log('\nphonic_s2s verb');

const PHONIC_OK = {
  label: 'phonic',
  model: 'phonic-1',
  llmOptions: {
    config: {
      system_prompt: 'You answer the phone for Juniper Cafe.',
      voice_id: 'sabrina',
      welcome_message: 'Juniper Cafe, how can I help?',
      tools: ['natural_conversation_ending', {type: 'custom_websocket', tool_schema: {type: 'function',
        function: {name: 'get_hours', description: 'Hours.', parameters: {type: 'object', properties: {}}, strict: true}}}],
      min_words_to_interrupt: 2
    },
    dtmf: {enable: true, finishOnKey: '#'}
  }
};

test('phonic_s2s normalizes to llm with vendor phonic', () => {
  const result = normalizeJambones(console, [{verb: 'phonic_s2s', ...PHONIC_OK}]);
  assert.strictEqual(Object.keys(result[0])[0], 'llm');
  assert.strictEqual(result[0].llm.vendor, 'phonic');
});

test('phonic_s2s accepts a config, a credential label or a key, and no llmOptions at all', () => {
  validateVerb('phonic_s2s', PHONIC_OK, console);
  validateVerb('phonic_s2s', {...PHONIC_OK, label: undefined, auth: {apiKey: 'ph_k'}}, console);
  validateVerb('phonic_s2s', {}, console);
});

test('phonic_s2s rejects malformed options', () => {
  assertThrows(() => validateVerb('phonic_s2s', {llmOptions: {config: 'x'}}, console));
  assertThrows(() => validateVerb('phonic_s2s', {llmOptions: {session_update: {}}}, console));
  assertThrows(() => validateVerb('phonic_s2s', {llmOptions: {config: {audio_speed: 3}}}, console));
  assertThrows(() => validateVerb('phonic_s2s', {auth: {apiKey: ''}}, console));
});

test('an app using phonic_s2s validates (exactly one oneOf match)', () => {
  const result = validateApp([{verb: 'answer'}, {verb: 'phonic_s2s', ...PHONIC_OK}], console);
  assert.strictEqual(result.valid, true, JSON.stringify(result.errors));
});

/* ---- meta_s2s (Meta Muse Realtime Voice) ---- */
console.log('\nmeta_s2s verb');

const META_S2S_OK = {
  label: 'meta',
  model: 'muse-realtime-voice-1.0',
  llmOptions: {
    session_update: {
      instructions: 'You answer the phone for Juniper Cafe.',
      audio: {input: {turn_detection: {create_response: true}}, output: {voice: 'rain'}},
      delegation: {type: 'RESPONSES', responses: {tools: [{type: 'function', name: 'get_hours', parameters: {}}]}}
    },
    response_create: {instructions: 'Greet the caller.'}
  }
};
const META_HANGUP = {hangup: {reason: 'done'}};

test('meta_s2s normalizes to llm with vendor meta', () => {
  const result = normalizeJambones(console, [{verb: 'meta_s2s', ...META_S2S_OK}]);
  assert.strictEqual(Object.keys(result[0])[0], 'llm');
  assert.strictEqual(result[0].llm.vendor, 'meta');
});

test('meta_s2s accepts a session, a label or a key, hangup without a delegation, and no llmOptions', () => {
  validateVerb('meta_s2s', META_S2S_OK, console);
  validateVerb('meta_s2s', {...META_S2S_OK, ...META_HANGUP, label: undefined, auth: {apiKey: 'k'}}, console);
  validateVerb('meta_s2s', META_HANGUP, console);
  validateVerb('meta_s2s', {llmOptions: {session_update: {delegation: {type: 'CLIENT'}}}}, console);
  validateVerb('meta_s2s', {}, console);
});

test('meta_s2s rejects malformed options and tools on a client delegation', () => {
  const client = {llmOptions: {session_update: {delegation: {type: 'CLIENT'}}}};
  assertThrows(() => validateVerb('meta_s2s', {...client, ...META_HANGUP}, console));
  assertThrows(() => validateVerb('meta_s2s', {...client, mcpServers: [{url: 'https://mcp.example.com'}]}, console));
  assertThrows(() => validateVerb('meta_s2s', {llmOptions: {session_update: {delegation: {type: 'responses'}}}}, console));
  assertThrows(() => validateVerb('meta_s2s', {llmOptions: {session_update: 'x'}}, console));
  assertThrows(() => validateVerb('meta_s2s', {llmOptions: {response_create: {voice: 'rain'}}}, console));
  assertThrows(() => validateVerb('meta_s2s', {auth: {apiKey: ''}}, console));
});

test('an app using meta_s2s validates (exactly one oneOf match)', () => {
  const result = validateApp([{verb: 'answer'}, {verb: 'meta_s2s', ...META_S2S_OK}], console);
  assert.strictEqual(result.valid, true, JSON.stringify(result.errors));
});

/* ---- agent turnDetection ---- */
console.log('\nagent turnDetection');

const agentLlm = {vendor: 'openai', model: 'gpt-4o'};

test('accepts turnDetection jambonz as a string and an object', () => {
  validateVerb('agent', {llm: agentLlm, turnDetection: 'jambonz'}, console);
  validateVerb('agent', {llm: agentLlm, turnDetection: {mode: 'jambonz', threshold: 0.6}}, console);
});

test('still accepts turnDetection krisp', () => {
  validateVerb('agent', {llm: agentLlm, turnDetection: {mode: 'krisp', threshold: 0.3, model: 'x'}}, console);
});

test('rejects an unknown turnDetection mode', () => {
  assertThrows(() => validateVerb('agent', {llm: agentLlm, turnDetection: 'smartturn'}, console));
  assertThrows(() => validateVerb('agent', {llm: agentLlm, turnDetection: {mode: 'smartturn'}}, console));
});

/* ---- agent noiseIsolation ---- */
console.log('\nagent noiseIsolation');

for (const vendor of ['krisp', 'rnnoise', 'kugelaudio', 'aicoustics', 'jambonz']) {
  test(`accepts noiseIsolation shorthand ${vendor}`, () => {
    validateVerb('agent', {llm: agentLlm, noiseIsolation: vendor}, console);
  });
}

test('accepts noiseIsolation aicoustics object form', () => {
  validateVerb('agent', {llm: agentLlm, noiseIsolation: {
    mode: 'aicoustics', level: 80, direction: 'write', model: 'quail-s-8khz.aicmodel'
  }}, console);
});

test('accepts noiseIsolation jambonz object form', () => {
  validateVerb('agent', {llm: agentLlm, noiseIsolation: {mode: 'jambonz', level: 60}}, console);
});

test('rejects an unknown noiseIsolation shorthand', () => {
  assertThrows(() => validateVerb('agent', {llm: agentLlm, noiseIsolation: 'nosuchvendor'}, console));
});

/* ---- assemblyai STT 3.7 options ---- */
const aaiGather = (o) => ({input: ['speech'], actionHook: '/x',
  recognizer: {vendor: 'assemblyai', language: 'en-US', assemblyAiOptions: o}});

test('accepts assemblyai mode, interruptionDelay, domain, agentContext', () => {
  validateVerb('gather', aaiGather({mode: 'min_latency', interruptionDelay: 300,
    domain: 'medical-v1', agentContext: 'How can I help?'}), console);
});

test('rejects assemblyai mode manual (no client endpointing)', () => {
  assertThrows(() => validateVerb('gather', aaiGather({mode: 'manual'}), console));
});

test('rejects assemblyai interruptionDelay over 1000', () => {
  assertThrows(() => validateVerb('gather', aaiGather({interruptionDelay: 1001}), console));
});

test('rejects assemblyai agentContext over 1750 chars', () => {
  assertThrows(() => validateVerb('gather', aaiGather({agentContext: 'a'.repeat(1751)}), console));
});

/* ---- summary ---- */
console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
