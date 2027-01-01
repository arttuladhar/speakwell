const corePracticeLoop = [
  "Record: Record yourself on video performing the daily exercise.",
  "Watch (Muted): Review body language, facial expressions, and gestures.",
  "Listen (Audio Only): Review fillers, vocal variety, and pacing."
];

const speakingRubricCriteria = {
  clarity: "How clearly the speaker communicates ideas and language.",
  structure: "How logically the ideas are ordered and signposted.",
  deliveryPace: "How well the speaking pace supports listener comprehension.",
  fillerControl: "How intentionally the speaker uses pauses rather than fillers.",
  lessonGoalFit: "How well the speech demonstrates this lesson's stated goal.",
};

const modules = [
  {
    "number": 1,
    "slug": "organization",
    "title": "Organization",
    "pillar": "Organization",
    "summary": "Give a listener a path through your ideas: a framework, the top points, and the turns between them.",
    "lessons": [
      {
        "kind": "lesson",
        "legacyDay": 5,
        "focus": "Structure stories into clear, logical narratives.",
        "presentation": "Use temporal signposts to avoid getting lost: past context, present state, future direction.",
        "exerciseDuration": "90 seconds each run",
        "durationSeconds": 90,
        "exercise": [
          "Choose a prompt (memory, career journey, proud project).",
          "Use signposts: In the past..., But now..., And in the future....",
          "Spend 2-3 sentences in each part.",
          "Repeat with 2-3 different prompts.",
          "Review for clarity and narrative flow."
        ],
        "reflection": [
          "Did structure reduce pressure versus free-flow speaking?",
          "Did signposts keep your answer on track?",
          "Was your story easier to follow on replay?"
        ],
        "resources": [
          {
            "title": "Tips and Techniques for More Confident and Compelling Presentations",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/matt-abrahams-tips-techniques-more-confident-compelling-presentations",
            "description": "Find the “Structure Sets You Free” section for the Past–Present–Future framework. Use its structure to organize your next story.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Your three-part story outline",
            "source": "Speakwell",
            "steps": [
              "Past: “When I first started learning ___, I struggled with ___.”",
              "Present: “Today, I can ___ because I changed ___.”",
              "Future: “Next, I want to ___, and my first step is ___.” Try this with a hobby, a project, or a personal goal."
            ]
          }
        ],
        "category": "Organization",
        "key": "1.1",
        "pillar": "Organization",
        "title": "Past, Present, Future"
      },
      {
        "kind": "lesson",
        "legacyDay": 9,
        "focus": "Deliver meaningful updates with implication and action.",
        "presentation": "Most people stop at facts (What). Strong speakers emphasize impact (So What) and next step (Now What).",
        "exerciseDuration": "5 minutes",
        "durationSeconds": 300,
        "exercise": [
          "Choose a work/life update topic.",
          "Use signposts: What's happening is..., This is important because..., So our next step is....",
          "Deliver 1-minute updates.",
          "Repeat with 2-3 new topics.",
          "Review for audience relevance and actionable close."
        ],
        "reflection": [
          "Which part was hardest: What, So What, or Now What?",
          "Did this structure speed up idea organization?",
          "Where can you apply this next (meeting/email/proposal)?"
        ],
        "resources": [
          {
            "title": "One Communication Tool You Should Add to Your Toolkit",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/one-communication-tool-you-should-add-your-toolkit",
            "description": "Read the What? So What? Now What? breakdown and its real-world examples. Notice how each update ends with a clear next step.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "A one-minute update template",
            "source": "Speakwell",
            "steps": [
              "What: “Our rehearsal moved to Thursday.” State the situation without background detail.",
              "So what: “That gives us one less day to make changes.” Explain why your listener should care.",
              "Now what: “Please send your slides by Wednesday morning.” End with an action. Replace the example with an update from your own life."
            ]
          }
        ],
        "category": "Organization",
        "key": "1.2",
        "pillar": "Organization",
        "title": "What? So What? Now What?"
      },
      {
        "kind": "lesson",
        "legacyDay": 10,
        "focus": "Deliver complete persuasive arguments.",
        "presentation": "Use PREP: Point, Reason, Example, Point to make clear and memorable arguments.",
        "exerciseDuration": "5-7 minutes",
        "durationSeconds": 420,
        "exercise": [
          "Pick an opinion-based prompt.",
          "Point: state your position clearly.",
          "Reason: explain why it matters.",
          "Example: provide short evidence/story.",
          "Point: restate your claim as the conclusion."
        ],
        "reflection": [
          "Did the example make your argument stronger?",
          "Did the final point land as a strong close?",
          "Which framework now feels most useful for your real use cases?"
        ],
        "resources": [
          {
            "title": "10 Tips from Toastmasters International",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2021/june/ten-tips-from-ti",
            "description": "Use Tip 5 as a reference for the complete PREP sequence: Point, Reason, Example, Point. Check that your argument includes all four parts.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Build your first PREP argument",
            "source": "Speakwell",
            "steps": [
              "Point: “We should make time for a weekly team demo.” Reason: “It helps us spot misunderstandings early.”",
              "Example: Describe a real occasion when showing your work helped someone understand it. Use a specific detail rather than an invented statistic.",
              "Point: “That’s why I recommend a short demo every Friday.” Now try your own topic: a habit worth adopting, a place worth visiting, or a change at work."
            ]
          }
        ],
        "category": "Organization",
        "key": "1.3",
        "pillar": "Organization",
        "title": "PREP"
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Organization",
        "key": "1.4",
        "pillar": "Organization",
        "title": "Choose a framework and adapt to your audience",
        "focus": "Choose one structure on purpose, then shift the emphasis for the person listening.",
        "presentation": "You already have three frameworks. The Stanford article linked below calls structure the thing that sets you free. Use that freedom to pick one framework and change only what this listener needs.",
        "exerciseDuration": "5 minutes",
        "durationSeconds": 300,
        "exercise": [
          "Name the listener and what they need: a decision, an update, or a story.",
          "Choose Past–Present–Future, What? So What? Now What?, or PREP. Say the choice out loud before you begin.",
          "Deliver a 60-second version for that listener.",
          "Deliver it again for a second listener. Keep the same framework and change the emphasis.",
          "Review whether the structure still holds after the change."
        ],
        "reflection": [
          "Which listener needed more context, and which needed the point sooner?",
          "Did you keep the framework once you started adapting?",
          "Where will you use this choice in a real conversation?"
        ],
        "resources": [
          {
            "title": "Tips and Techniques for More Confident and Compelling Presentations",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/matt-abrahams-tips-techniques-more-confident-compelling-presentations",
            "description": "Find the “Structure Sets You Free” section for the Past–Present–Future framework. Compare that shape with the other frameworks in this module and choose one for the listener in front of you.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Two listeners, one framework",
            "source": "Speakwell",
            "steps": [
              "Listener A needs a decision. Listener B needs the story of how you got here. Write one sentence for each need.",
              "Pick one framework and speak for 60 seconds to Listener A.",
              "Speak again to Listener B. Change the emphasis, not the framework. Note what you moved and what you kept."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Organization",
        "key": "1.5",
        "pillar": "Organization",
        "title": "Prioritize your top points, signposts and transitions",
        "focus": "Put the most important points first, and mark the turn from one point to the next.",
        "presentation": "A listener should know which point matters most and when you have moved on. The linked article shows a short structure that ends on a clear next step. Use signposts so those turns are easy to hear.",
        "exerciseDuration": "5 minutes",
        "durationSeconds": 300,
        "exercise": [
          "List three points you could make on one topic. Mark the one the listener must remember.",
          "Open with that point. Give the other two only if they support it.",
          "Speak for one minute. Use a signpost before each turn: “The main point is…”, “The reason is…”, “So the next step is…”.",
          "Record it and listen only for the signposts.",
          "If a turn was hard to hear, replace that sentence and try once more."
        ],
        "reflection": [
          "Did the top point arrive in the first two sentences?",
          "Which signpost was easiest to say, and which felt stiff?",
          "Where did a transition save the listener from guessing?"
        ],
        "resources": [
          {
            "title": "One Communication Tool You Should Add to Your Toolkit",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/one-communication-tool-you-should-add-your-toolkit",
            "description": "Read the What? So What? Now What? breakdown and its real-world examples. Notice how each update ends with a clear next step, and borrow one signpost you can say again.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Top point, then the turn",
            "source": "Speakwell",
            "steps": [
              "Write three points. Mark the one that has to survive if you are cut off.",
              "Speak for one minute. Say “The main point is…” before that point and “The next step is…” before the close.",
              "Listen back. Add a signpost anywhere a turn was silent."
            ]
          }
        ]
      },
      {
        "kind": "checkpoint",
        "legacyDay": null,
        "category": "Organization",
        "key": "1.checkpoint",
        "pillar": "Organization",
        "title": "Story structure",
        "focus": "Practice story structure on its own.",
        "presentation": "This checkpoint uses one drill from the old recap. Tell a short story with a past, a present, and a future, and review only that shape.",
        "exerciseDuration": "2 minutes",
        "durationSeconds": 120,
        "exercise": [
          "Drill 5: Past-Present-Future structure only.",
          "Choose one story: a memory, a project, or a change you are in the middle of.",
          "Speak for 2 minutes with a past, a present, and a future.",
          "Review only whether a listener could follow the three parts."
        ],
        "reflection": [
          "Could you hear the three parts without looking at notes?",
          "Where did the story leave the structure?",
          "Which signpost will you reuse?"
        ],
        "resources": [
          {
            "title": "Tips and Techniques for More Confident and Compelling Presentations",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/matt-abrahams-tips-techniques-more-confident-compelling-presentations",
            "description": "Find the “Structure Sets You Free” section for the Past–Present–Future framework. Use its structure to organize your next story.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Past, present, future only",
            "source": "Speakwell",
            "steps": [
              "Pick one story you can tell in two minutes.",
              "Say the past, the present, and the future out loud, in that order.",
              "Listen once. Note the part that was missing or rushed."
            ]
          }
        ]
      }
    ]
  },
  {
    "number": 2,
    "slug": "precision",
    "title": "Precision",
    "pillar": "Precision",
    "summary": "Trade vague wording for exact words, clear terms, and specifics you can stand behind.",
    "lessons": [
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Precision",
        "key": "2.1",
        "pillar": "Precision",
        "title": "Replace vague words with exact ones",
        "focus": "Swap a vague word for one a listener can picture.",
        "presentation": "Vague words give a listener nothing to hold. The linked “Focus, focus, focus” takeaway is about making the message specific for the person in front of you. Start by replacing one vague word with an exact one.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "Pick a sentence you might actually say. Underline the vague words, such as some, things, better, soon, or a lot.",
          "Replace each one with a word or phrase a listener could picture or check.",
          "Say the vague sentence once, then the exact sentence once.",
          "Record both. Listen for which sentence a stranger could act on.",
          "Try one more sentence from a different topic."
        ],
        "reflection": [
          "Which vague word was hardest to replace?",
          "Did the exact version get shorter, longer, or simply clearer?",
          "Which exact word do you want ready for the next conversation?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. Use it to replace one vague word with a word your listener can picture.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Vague, then exact",
            "source": "Speakwell",
            "steps": [
              "Start with: “We should improve things soon.”",
              "Rewrite it so a teammate could tell what changes, and by when. A shape to adapt: “Let’s finish the opening slide before Thursday’s rehearsal.”",
              "Say both versions. Keep the rewrite only if it is more exact, not merely longer."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Precision",
        "key": "2.2",
        "pillar": "Precision",
        "title": "Define terms and remove ambiguity",
        "focus": "Say what you mean by a word before the listener has to guess.",
        "presentation": "A familiar word can still mean two things. Define the term, then continue. The linked Toastmasters tip pairs a point with a reason; a definition keeps that point to one meaning.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "Choose a word you use often that could be misunderstood, such as done, soon, quality, or feedback.",
          "Say your point in one sentence using that word.",
          "Add one sentence that defines it for this listener. For example: “By done, I mean the draft is ready for review.”",
          "Repeat with a second word.",
          "Listen back. Check that each definition removes a second meaning rather than starting a new topic."
        ],
        "reflection": [
          "Which word had a second meaning you had not noticed?",
          "Did the definition make the next sentence easier to follow?",
          "Where will you define a term before you argue for it?"
        ],
        "resources": [
          {
            "title": "10 Tips from Toastmasters International",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2021/june/ten-tips-from-ti",
            "description": "Tip 5 introduces a point followed by a reason. Before the reason, define any word in the point that this listener could take two ways.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "One word, one meaning",
            "source": "Speakwell",
            "steps": [
              "Pick “done,” “soon,” or “ready.”",
              "Say a point that uses the word, then one sentence that defines it for a specific person.",
              "Check the recording: could that person act without asking what you meant?"
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Precision",
        "key": "2.3",
        "pillar": "Precision",
        "title": "Specifics and numbers",
        "focus": "Use a real detail or number when you have one, and skip invented precision.",
        "presentation": "A specific detail can do the work of a vague claim. The linked article’s examples are built from real situations. Use a number, a name, or a moment only when it is true.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "State a claim you believe, in one sentence, with no number.",
          "Add one true specific: a count, a name, a place, or a moment you witnessed.",
          "If you do not have a number, say the specific without inventing one.",
          "Speak the claim and the specific in under 30 seconds.",
          "Repeat with a second claim."
        ],
        "reflection": [
          "Did the specific make the claim easier to believe?",
          "Where were you tempted to invent a number?",
          "Which real detail will you keep the next time you make this point?"
        ],
        "resources": [
          {
            "title": "One Communication Tool You Should Add to Your Toolkit",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/one-communication-tool-you-should-add-your-toolkit",
            "description": "Read the What? So What? Now What? breakdown and its real-world examples. Notice where a concrete detail carries the point, and use one true detail of your own.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "One true detail",
            "source": "Speakwell",
            "steps": [
              "Claim: “Practice is helping.” Add one true detail from your own sessions.",
              "Say it in two sentences. Do not add a statistic you do not have.",
              "Listen back. Keep the detail if someone who was there could recognize it."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Precision",
        "key": "2.4",
        "pillar": "Precision",
        "title": "Say it another way",
        "focus": "Restate the same point in a second sentence without adding a new claim.",
        "presentation": "When the first wording is fuzzy, say the same point another way. The linked article is about unplanned speaking. Use the second sentence to clarify, not to start a new topic.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "State one point in a single sentence.",
          "Say it again with different words. Do not add a reason, an example, or a new opinion.",
          "Ask whether a listener would know these two sentences are the same point.",
          "If the second sentence drifted, try once more.",
          "Repeat with a second point."
        ],
        "reflection": [
          "Did the second sentence clarify the first, or replace it with something else?",
          "Which wording would you keep if you could say only one sentence?",
          "When would restating help, and when would it waste the listener’s time?"
        ],
        "resources": [
          {
            "title": "Be Better at Spontaneous Speaking",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/be-better-spontaneous-speaking",
            "description": "Explore how to approach unplanned speaking. When the first sentence is fuzzy, restate the same point in plainer words before you add anything new.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Same point, second sentence",
            "source": "Speakwell",
            "steps": [
              "Point: “I want a shorter weekly meeting.”",
              "Say it again without the word “meeting,” and without adding a reason.",
              "Check that both sentences ask for the same thing."
            ]
          }
        ]
      },
      {
        "kind": "checkpoint",
        "legacyDay": null,
        "category": "Precision",
        "key": "2.checkpoint",
        "pillar": "Precision",
        "title": "Exact wording",
        "focus": "Check that vague wording, undefined terms, and missing specifics do not sneak back in.",
        "presentation": "This checkpoint is one pass over precision. Speak for a minute, then listen only for exact words, defined terms, and true specifics.",
        "exerciseDuration": "3 minutes",
        "durationSeconds": 180,
        "exercise": [
          "Choose a topic you know well and speak for one minute.",
          "Listen back. Mark one vague word, one term you did not define, and one place a true specific would help.",
          "Say a 30-second revision that fixes those three.",
          "Stop. Do not add a new topic in the revision."
        ],
        "reflection": [
          "Which of the three fixes changed the meaning most?",
          "Did the revision stay on the same point?",
          "What will you listen for next time?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. On the replay, mark one vague word and replace it.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Three precision fixes",
            "source": "Speakwell",
            "steps": [
              "Speak for one minute on a topic you know.",
              "Mark one vague word, one undefined term, and one missing true detail.",
              "Say a 30-second revision that fixes only those three."
            ]
          }
        ]
      }
    ]
  },
  {
    "number": 3,
    "slug": "conciseness",
    "title": "Conciseness",
    "pillar": "Conciseness",
    "summary": "Lead with the point, shorten the update, and answer in the time the question deserves.",
    "lessons": [
      {
        "kind": "lesson",
        "legacyDay": 7,
        "focus": "Answer directly and concisely.",
        "presentation": "Give the answer first, then optional explanation. Practice short, complete responses.",
        "exerciseDuration": "3 minutes",
        "durationSeconds": 180,
        "exercise": [
          "Prepare 5-10 simple questions.",
          "For each, answer in ~10 seconds.",
          "Reframe question in your answer for clarity.",
          "Stop immediately after the BLUF.",
          "Repeat rapid-fire for full time."
        ],
        "reflection": [
          "How hard was it to stop without over-explaining?",
          "Did answers feel crisp and complete?",
          "Did question reframing improve response speed?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. Apply it by giving your answer in the first sentence.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Answer-first flash prompts",
            "source": "Speakwell",
            "steps": [
              "Answer each in one sentence: What should we do this weekend? Which tool would you recommend? Is the project on track? What should we prioritize today? What did you learn this week?",
              "Example: “We should prioritize the rehearsal today.” Stop there before deciding whether more detail is needed.",
              "Repeat with a 10-second limit per answer. Check that your first sentence answers the actual question."
            ]
          }
        ],
        "category": "Conciseness",
        "key": "3.1",
        "pillar": "Conciseness",
        "title": "BLUF"
      },
      {
        "kind": "lesson",
        "legacyDay": 3,
        "focus": "Replace filler words with purposeful silence.",
        "presentation": "Filler words are a buffering signal. Convert that signal into calm, controlled pauses.",
        "exerciseDuration": "3 minutes",
        "durationSeconds": 180,
        "exercise": [
          "Repeat a narration-style talk for 3 minutes.",
          "Aim for zero fillers (um/uh).",
          "When a filler is coming, stop and take a 2-second silent breath.",
          "Resume with the next sentence only when ready.",
          "Review audio specifically for filler slips."
        ],
        "reflection": [
          "How often did you catch a filler before saying it?",
          "Did slower pace improve control or increase anxiety?",
          "When fillers slipped through, what triggered them?"
        ],
        "resources": [
          {
            "title": "Drop Those Crutches",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2019/feb/drop-those-crutches",
            "description": "Read about habitual filler words and deliberate pauses. Use the article to choose one verbal habit to notice in your next recording.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "A pause-and-listen scorecard",
            "source": "Speakwell",
            "steps": [
              "Speak about your morning routine for one minute and listen back. Tally your most frequent filler word.",
              "Repeat the same topic. Leave a quiet breath between ideas when you feel that filler coming.",
              "Compare the two takes: note filler counts and whether the pauses sounded comfortable. Aim for awareness, not a perfect score."
            ]
          }
        ],
        "category": "Conciseness",
        "key": "3.2",
        "pillar": "Conciseness",
        "title": "Conquering Filler Words"
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Conciseness",
        "key": "3.3",
        "pillar": "Conciseness",
        "title": "Compress 90 s to 45 s to 20 s",
        "focus": "Keep the point while the time gets shorter.",
        "presentation": "The linked “Focus, focus, focus” takeaway is about concise, audience-centered communication. Tell the same update three times, shorter each time, without dropping the point.",
        "exerciseDuration": "90, then 45, then 20 seconds",
        "durationSeconds": 155,
        "exercise": [
          "Choose one update a listener actually needs.",
          "Give it in 90 seconds. Include the point, one reason, and one specific.",
          "Give the same update in 45 seconds. Keep the point and the specific.",
          "Give it in 20 seconds. Keep the point and cut the rest.",
          "Listen to the 20-second version first. If the point is missing, restore it and cut something else."
        ],
        "reflection": [
          "What did the 20-second version still have?",
          "What did you cut that the listener did not need?",
          "Which length matches the way you are usually asked to speak?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. Use it to cut a 90-second update down without dropping the point.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Three lengths, one point",
            "source": "Speakwell",
            "steps": [
              "Write the point in one sentence before you start.",
              "Speak for 90 seconds, then 45, then 20, on that same point.",
              "Play the shortest take. If the point is gone, put it back in the first sentence and cut an example."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Conciseness",
        "key": "3.4",
        "pillar": "Conciseness",
        "title": "Concise answers",
        "focus": "Answer the question that was asked, in a few sentences, then stop.",
        "presentation": "A concise answer starts with the answer. The linked article describes giving the point first. Use that shape on questions you might actually be asked.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "Write five questions you could be asked in a meeting, an interview, or at home.",
          "Answer each in two sentences or fewer. The first sentence must answer the question.",
          "Stop when the answer is complete. Do not add background unless the question asked for it.",
          "Record the set.",
          "Replay and check that each first sentence answers the question that was asked."
        ],
        "reflection": [
          "Which answer kept going after the question was answered?",
          "Did any first sentence dodge the question?",
          "Which answer would you reuse as a pattern?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. Apply it by giving your answer in the first sentence.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Answer, then stop",
            "source": "Speakwell",
            "steps": [
              "Questions you can use: What should we do first? Are you ready? What did you decide? What do you need from me? What is the risk?",
              "Answer each in two sentences. Put the answer in the first.",
              "Listen for a first sentence that never answers. Say that one again."
            ]
          }
        ]
      },
      {
        "kind": "checkpoint",
        "legacyDay": null,
        "category": "Conciseness",
        "key": "3.checkpoint",
        "pillar": "Conciseness",
        "title": "Fillers and pauses",
        "focus": "Notice the filler habit and practice a pause in its place.",
        "presentation": "Filler words are a habit to notice and control, not a mistake to erase. This checkpoint uses one drill from the old recap: a pause where a filler was about to go.",
        "exerciseDuration": "2 minutes",
        "durationSeconds": 120,
        "exercise": [
          "Drill 3: No fillers only.",
          "Speak on a familiar topic for 2 minutes.",
          "When a filler is coming, pause and breathe, then continue.",
          "Review the take for pauses you caught and fillers that still slipped through.",
          "Note the habit. Do not chase a perfect count."
        ],
        "reflection": [
          "Which filler showed up most?",
          "Did the pause feel like control, or like a gap you wanted to fill?",
          "What will you listen for in the next conversation?"
        ],
        "resources": [
          {
            "title": "Drop Those Crutches",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2019/feb/drop-those-crutches",
            "description": "Read about habitual filler words and deliberate pauses. Use the article to choose one verbal habit to notice in your next recording.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "One habit, one pause",
            "source": "Speakwell",
            "steps": [
              "Name the filler you use most. Say it once so you can hear it.",
              "Speak for two minutes. Pause when that habit starts.",
              "Tally slips and pauses. The tally is for noticing, not for a score of zero."
            ]
          }
        ]
      }
    ]
  },
  {
    "number": 4,
    "slug": "eloquence",
    "title": "Eloquence",
    "pillar": "Eloquence",
    "summary": "Shape your voice, your word choice, and a repeated talk so the message is easy to hear.",
    "lessons": [
      {
        "kind": "lesson",
        "legacyDay": 2,
        "focus": "Break monotone delivery by using full vocal range.",
        "presentation": "Stretch your voice by practicing extremes so normal conversational tone becomes more dynamic.",
        "exerciseDuration": "3 minutes",
        "durationSeconds": 180,
        "exercise": [
          "Speak on any topic while changing volume every 15-20 seconds.",
          "Level 1-2: Whisper.",
          "Level 5: Normal conversation.",
          "Level 10: Loud stage voice.",
          "Review how pace and gestures change at each level."
        ],
        "reflection": [
          "Which was harder: whisper or shout?",
          "Was the contrast clearly audible?",
          "How did body language shift between quiet and loud delivery?"
        ],
        "resources": [
          {
            "title": "The Most Common Technique—Volume",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2017/mar2017/volume",
            "description": "Learn how volume changes can add emphasis. Listen for whether your louder and quieter moments serve the meaning of your words.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "One sentence, three deliveries",
            "source": "Speakwell",
            "steps": [
              "Use this line: “I have something exciting to share with you.”",
              "Say it quietly to one person, conversationally to a friend, then project it toward the back of a room. Keep your voice comfortable; don’t force a shout.",
              "Record all three versions. Which words become more noticeable as you change the volume?"
            ]
          }
        ],
        "category": "Eloquence",
        "key": "4.1",
        "pillar": "Eloquence",
        "title": "The Volume Dial"
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Eloquence",
        "key": "4.2",
        "pillar": "Eloquence",
        "title": "Active vocabulary",
        "focus": "Move a precise word from one you recognize into one you can say.",
        "presentation": "A word you only recognize will not show up under pressure. Choose words you want to be able to say, not just recognize. The linked article is about unplanned speaking; use one exact word in a sentence you would actually say.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "List five precise words you want available. Use words from your own work, or start with tradeoff, constraint, outcome, deadline, and risk.",
          "For each word, say one sentence you could use in a real conversation.",
          "Record the five sentences.",
          "Replace any sentence that sounds like a vocabulary drill instead of something you would say.",
          "Keep the three you would actually use."
        ],
        "reflection": [
          "Which word felt natural in a sentence?",
          "Which sentence sounded borrowed?",
          "Which three words will you try in a real conversation?"
        ],
        "resources": [
          {
            "title": "Be Better at Spontaneous Speaking",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/be-better-spontaneous-speaking",
            "description": "Explore how to approach unplanned speaking. Choose one exact word you want available without searching, and use it in a sentence you would actually say.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Five words you would say",
            "source": "Speakwell",
            "steps": [
              "Pick five precise words from your work, or start with tradeoff, constraint, outcome, deadline, and risk.",
              "Say one real sentence for each.",
              "Cross out any sentence you would not say to a colleague, and write a plainer one."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Eloquence",
        "key": "4.3",
        "pillar": "Eloquence",
        "title": "Rhetorical devices, precise not showy",
        "focus": "Use one device only when it makes the point clearer.",
        "presentation": "A contrast, a short repetition, or a three-part list can make a point easier to remember. If it only makes the sentence louder, leave it out. The linked tip pairs a point with a reason; add a device only in service of that pair.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "State a point and a reason in two plain sentences.",
          "Try one device: a contrast (“not this, but that”), a repeated word, or a list of three.",
          "Say the plain version, then the version with the device.",
          "Keep the device only if the point is clearer.",
          "If it sounds showy, return to the plain version and stop."
        ],
        "reflection": [
          "Did the device make the point easier to remember?",
          "Where did it draw attention to you instead of the point?",
          "Which device, if any, will you keep?"
        ],
        "resources": [
          {
            "title": "10 Tips from Toastmasters International",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2021/june/ten-tips-from-ti",
            "description": "Tip 5 introduces a point followed by a reason. Add a contrast, a repetition, or a list of three only if that pair becomes easier to remember.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Plain, then one device",
            "source": "Speakwell",
            "steps": [
              "Say a point and a reason with no decoration.",
              "Add one contrast, one repeated word, or one list of three.",
              "Keep the version a listener could repeat after one hearing."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Eloquence",
        "key": "4.4",
        "pillar": "Eloquence",
        "title": "Repeat to polish, 4/3/2",
        "focus": "Tell the same talk three times, a minute shorter each time.",
        "presentation": "Repetition is how a talk gets cleaner. The linked article is about making rehearsal time productive. Tell the same talk in four minutes, then three, then two, and keep what still serves the point.",
        "exerciseDuration": "4, then 3, then 2 minutes",
        "durationSeconds": 540,
        "exercise": [
          "Choose one talk you may need to give. Outline the point, one reason, and one example.",
          "Deliver it in 4 minutes.",
          "Deliver the same talk in 3 minutes. Cut a detour, not the point.",
          "Deliver it in 2 minutes.",
          "Listen to the shortest version. Restore anything essential you cut, and cut something else."
        ],
        "reflection": [
          "What improved by the third telling?",
          "What did you cut that should stay?",
          "Which version would you give if you had two minutes of someone’s attention?"
        ],
        "resources": [
          {
            "title": "Prep Talk",
            "source": "Toastmasters International",
            "url": "https://www.toastmasters.org/magazine/magazine-issues/2019/oct/prep-talk",
            "description": "Explore ways to make rehearsal time productive. Choose one preparation technique, then repeat the same talk shorter each time.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Same talk, three lengths",
            "source": "Speakwell",
            "steps": [
              "Write the point in one line before the first telling.",
              "Speak for 4 minutes, then 3, then 2.",
              "After the shortest take, put back anything the listener cannot do without, and remove a detail that only you enjoyed."
            ]
          }
        ]
      },
      {
        "kind": "checkpoint",
        "legacyDay": null,
        "category": "Eloquence",
        "key": "4.checkpoint",
        "pillar": "Eloquence",
        "title": "Volume variety",
        "focus": "Change volume on purpose, and check that the change serves the meaning.",
        "presentation": "This checkpoint isolates volume. The linked article is about how volume can add emphasis. Change how loud you are, and listen for whether the change serves the words.",
        "exerciseDuration": "2 minutes",
        "durationSeconds": 120,
        "exercise": [
          "Drill 2: Volume variety only.",
          "Speak on any topic for 2 minutes.",
          "Change volume every 15-20 seconds: quiet, conversational, then projected.",
          "Keep your voice comfortable. Do not force a shout.",
          "Review only whether the contrast is audible and whether it matches the meaning."
        ],
        "reflection": [
          "Which level was hardest to choose on purpose?",
          "Did a louder moment land on an important word?",
          "Where did the volume change ignore the meaning?"
        ],
        "resources": [
          {
            "title": "The Most Common Technique—Volume",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2017/mar2017/volume",
            "description": "Learn how volume changes can add emphasis. Listen for whether your louder and quieter moments serve the meaning of your words.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Quiet, conversational, projected",
            "source": "Speakwell",
            "steps": [
              "Choose one sentence you care about.",
              "Say it quietly, conversationally, then projected toward the back of a room. Stay comfortable.",
              "Listen for the words that become clearer, and for any change that is only louder."
            ]
          }
        ]
      }
    ]
  },
  {
    "number": 5,
    "slug": "relevance",
    "title": "Relevance",
    "pillar": "Relevance",
    "summary": "Decide what this listener needs, what to leave out, and when to stop.",
    "lessons": [
      {
        "kind": "lesson",
        "legacyDay": 8,
        "focus": "Expand BLUF with Point-Explanation structure.",
        "presentation": "State your point, then support it with a fluid because-clause explanation.",
        "exerciseDuration": "5 minutes",
        "durationSeconds": 300,
        "exercise": [
          "Pick an object nearby.",
          "Part 1 (10s): Make one clear point about it.",
          "Part 2 (30-45s): Explain why using natural associations.",
          "Switch objects and repeat 3-4 rounds.",
          "Review for point-to-explanation coherence."
        ],
        "reflection": [
          "Did your explanation stay tied to your point?",
          "Were you able to layer delivery skills too?",
          "How did this feel for thinking on your feet?"
        ],
        "resources": [
          {
            "title": "10 Tips from Toastmasters International",
            "source": "Toastmasters International",
            "url": "https://toastmasters.org/magazine/magazine-issues/2021/june/ten-tips-from-ti",
            "description": "Tip 5 introduces a point followed by a reason. Practice just that opening pair today; you’ll add evidence and a closing point on Day 10.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "The “because” bridge",
            "source": "Speakwell",
            "steps": [
              "Choose a notebook, a water bottle, or a pair of headphones. State one opinion about it in 10 seconds.",
              "Connect with “because…” and spend 30–45 seconds explaining that opinion. Example: “A notebook helps me focus because writing an idea down gives me one thing to work on.”",
              "Switch objects for three rounds. On replay, check that each explanation supports its opening point."
            ]
          }
        ],
        "category": "Relevance",
        "key": "5.1",
        "pillar": "Relevance",
        "title": "Word Association Lightning"
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Relevance",
        "key": "5.2",
        "pillar": "Relevance",
        "title": "What does this listener need?",
        "focus": "Name what this listener needs before you decide what to say.",
        "presentation": "Relevance starts with the listener, not with everything you know. The linked takeaway is about audience-centered communication. Say what this person needs, then speak only toward that.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "Name one real listener and the situation: a meeting, a call, or a conversation in the room.",
          "Finish this sentence out loud: “They need…” Name a decision, a reassurance, a fact, or a next step.",
          "Speak for one minute aimed only at that need.",
          "Note one thing you wanted to say that this listener does not need.",
          "Leave that thing out and try the minute again."
        ],
        "reflection": [
          "Was the need a guess, or something you could check?",
          "What did you leave out, and did the message get clearer?",
          "How would you ask this listener what they need next time?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. Name what this listener needs before you choose what to include.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "They need…",
            "source": "Speakwell",
            "steps": [
              "Write the listener’s name and one need.",
              "Speak for one minute to that need only.",
              "Cross out a sentence that served you more than them, and say the minute again without it."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Relevance",
        "key": "5.3",
        "pillar": "Relevance",
        "title": "Include or skip",
        "focus": "Sort what you could say into what this listener needs and what they do not.",
        "presentation": "Not every true point belongs in this conversation. The linked article shows updates that end on a next step. Keep the lines that help that step, and skip the rest.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "List six things you could say about one update.",
          "Mark each line Include or Skip for one specific listener.",
          "Speak for 45 seconds using only the Include lines.",
          "If you used a Skip line, say it again without it.",
          "Check that what remains still reaches a next step."
        ],
        "reflection": [
          "Which skipped line was hardest to leave out?",
          "Did the shorter version still end with a next step?",
          "What rule will you use to skip next time?"
        ],
        "resources": [
          {
            "title": "One Communication Tool You Should Add to Your Toolkit",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/one-communication-tool-you-should-add-your-toolkit",
            "description": "Read the What? So What? Now What? breakdown and its real-world examples. Notice how each update ends with a clear next step, and skip any line that does not help that step.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Include or skip",
            "source": "Speakwell",
            "steps": [
              "List six possible lines for one update.",
              "Label each Include or Skip for one listener.",
              "Speak only the Include lines, and end with the next step."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Relevance",
        "key": "5.4",
        "pillar": "Relevance",
        "title": "When to stop",
        "focus": "Stop when the listener has what they need.",
        "presentation": "Stopping is part of the message. The linked takeaway is to put the focus in the first sentence. Continue only while the listener still needs something, then stop.",
        "exerciseDuration": "3 minutes",
        "durationSeconds": 180,
        "exercise": [
          "Use a question a listener might ask you.",
          "Answer it in the first sentence.",
          "Add one more sentence only if it meets a need you can name.",
          "Stop, and leave a pause so you can feel the ending.",
          "Repeat with two more questions."
        ],
        "reflection": [
          "Where did you keep talking after the need was met?",
          "Did the pause at the end feel unfinished, or clean?",
          "What sentence will you use as a close?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. Apply it by giving the answer in the first sentence, then stop when the listener has what they need.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Answer, need, stop",
            "source": "Speakwell",
            "steps": [
              "One question. Answer it in the first sentence.",
              "Add a second sentence only if you can name the need it meets.",
              "Stop and leave a short pause. If you want to add “and also,” that is the cue that you are done."
            ]
          }
        ]
      },
      {
        "kind": "checkpoint",
        "legacyDay": null,
        "category": "Relevance",
        "key": "5.checkpoint",
        "pillar": "Relevance",
        "title": "Listener fit",
        "focus": "Check that one short update fits this listener and ends on time.",
        "presentation": "This checkpoint asks three questions of one update: What does this listener need? What will you skip? When will you stop?",
        "exerciseDuration": "3 minutes",
        "durationSeconds": 180,
        "exercise": [
          "Name the listener and their need in one sentence.",
          "Give a 45-second update that serves that need.",
          "Afterward, name one thing you included that you should have skipped.",
          "Say the close again, and stop.",
          "Review only fit: the need, what you included, and the ending."
        ],
        "reflection": [
          "Did the opening name a real need?",
          "What should have been skipped?",
          "Did you stop while they still needed something, or after they did not?"
        ],
        "resources": [
          {
            "title": "How to “Think Faster and Talk Smarter”: a Masterclass with Matt Abrahams",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/how-think-faster-talk-smarter-masterclass-matt-abrahams",
            "description": "Read the “Focus, focus, focus” takeaway for concise, audience-centered communication. Use the replay to check the listener’s need, one line to skip, and the moment you stop.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Need, skip, stop",
            "source": "Speakwell",
            "steps": [
              "Write the listener and the need in one line.",
              "Speak for 45 seconds, then name one line to skip.",
              "Say the close once more and stop."
            ]
          }
        ]
      }
    ]
  },
  {
    "number": 6,
    "slug": "confidence",
    "title": "Confidence",
    "pillar": "Confidence",
    "summary": "Speak with fluency and expression, stay composed when a question arrives early, and close with phrases you trust.",
    "lessons": [
      {
        "kind": "lesson",
        "legacyDay": 1,
        "focus": "Build fluency and reduce the mental friction that causes freezing, mumbling, or rambling.",
        "presentation": "Today is fluency over perfection. Reduce self-editing so words can flow under pressure.",
        "exerciseDuration": "2 minutes",
        "durationSeconds": 120,
        "exercise": [
          "Pick any object nearby.",
          "Talk continuously about it for 2 minutes.",
          "Do not pause to think; keep verbal momentum.",
          "If stuck, narrate what you are thinking in the moment.",
          "Review with the Core Practice Loop."
        ],
        "reflection": [
          "Did speaking without filtering become easier after the first 30 seconds?",
          "Did your audio feel rambling or flowing?",
          "What body language patterns appeared when searching for words?"
        ],
        "resources": [
          {
            "title": "Be Better at Spontaneous Speaking",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/be-better-spontaneous-speaking",
            "description": "Explore how to approach unplanned speaking. Pick one idea to try when you feel yourself overthinking your next sentence.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Your no-filter prompt bank",
            "source": "Speakwell",
            "steps": [
              "Choose one: a mug, a key, a shoe, or a window.",
              "Start with “What I notice about this is…” Then describe its shape, purpose, and a memory it brings up.",
              "If you get stuck, try “Another thing this makes me think of is…” Keep exploring rather than starting over."
            ]
          }
        ],
        "category": "Confidence",
        "key": "6.1",
        "pillar": "Confidence",
        "title": "Removing the Filter"
      },
      {
        "kind": "lesson",
        "legacyDay": 4,
        "focus": "Use facial expression to shape vocal tone.",
        "presentation": "A smile changes vocal resonance and perceived energy. Train expressive tone through facial setup.",
        "exerciseDuration": "2 minutes",
        "durationSeconds": 120,
        "exercise": [
          "Pick a positive topic and smile for 3 seconds before speaking.",
          "Maintain smile throughout the first minute.",
          "Switch to a boring topic while keeping the smile.",
          "Observe vocal energy and expression consistency.",
          "Review with muted and audio passes."
        ],
        "reflection": [
          "Did you look more approachable on video?",
          "Could you hear the smile in your voice?",
          "Did your tone drop when switching to the boring topic?"
        ],
        "resources": [
          {
            "title": "Gestures and Body Language",
            "source": "Toastmasters International",
            "url": "https://www.toastmasters.org/resources/public-speaking-tips/gestures-and-body-language",
            "description": "Explore nonverbal delivery, including facial expression. Watch your recording on mute and notice whether your expression fits the message.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Match your face to your message",
            "source": "Speakwell",
            "steps": [
              "Try a warm welcome: “I’m really glad you could join us today.” Let your expression match that intention.",
              "Now describe a small success you enjoyed this week. Use a natural smile rather than holding a fixed expression.",
              "Watch muted for approachability, then listen without video for warmth. Write down one difference you noticed."
            ]
          }
        ],
        "category": "Confidence",
        "key": "6.2",
        "pillar": "Confidence",
        "title": "Speak with a Smile"
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Confidence",
        "key": "6.3",
        "pillar": "Confidence",
        "title": "Composure under pressure",
        "focus": "Begin before you feel fully ready, without abandoning the point.",
        "presentation": "Pressure often shows up as a question that arrives early. The linked article is about unplanned speaking. Start with one sentence you trust, then give the listener the point.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "Write three questions you hope no one asks yet.",
          "For each, prepare only a first sentence you can say while you think, such as “The short answer is…” or “Here is what I know so far…”",
          "Read each question aloud and answer immediately.",
          "Answer for 30 seconds. Do not apologize for a pause.",
          "Review whether you reached a point, not whether you felt calm the whole time."
        ],
        "reflection": [
          "What did you do in the first three seconds?",
          "Did a prepared first sentence help you start?",
          "Where did you recover the point after a stumble?"
        ],
        "resources": [
          {
            "title": "Be Better at Spontaneous Speaking",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/be-better-spontaneous-speaking",
            "description": "Explore how to approach unplanned speaking. Pick one idea to try when a question arrives before you feel ready.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "A first sentence you trust",
            "source": "Speakwell",
            "steps": [
              "Write three hard questions.",
              "For each, prepare a first sentence you can say immediately: “The short answer is…” or “Here is what I know so far…”",
              "Answer for 30 seconds. Listen for whether the point arrives, not for a flawless start."
            ]
          }
        ]
      },
      {
        "kind": "lesson",
        "legacyDay": null,
        "category": "Confidence",
        "key": "6.4",
        "pillar": "Confidence",
        "title": "Go-to phrases and transitions",
        "focus": "Keep a few phrases you can say for an opening, a turn, and a close.",
        "presentation": "Under pressure, a phrase you have practiced is easier than a sentence you invent. The linked section on structure shows simple signposts. Choose a few that sound like you.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "Write one opening, one transition, and one close you would actually say.",
          "You can adapt these: “The short version is…”, “What that means is…”, “So the next step is…”",
          "Say all three in order about a real topic, as a 45-second turn.",
          "Replace any phrase that sounds like someone else.",
          "Record the three phrases alone, then the short turn."
        ],
        "reflection": [
          "Which phrase sounded like you?",
          "Which one would you remember if you were interrupted?",
          "Where will you keep these so you can reuse them?"
        ],
        "resources": [
          {
            "title": "Tips and Techniques for More Confident and Compelling Presentations",
            "source": "Stanford Graduate School of Business",
            "url": "https://www.gsb.stanford.edu/insights/matt-abrahams-tips-techniques-more-confident-compelling-presentations",
            "description": "Find the “Structure Sets You Free” section for the Past–Present–Future framework. Borrow one signpost you can reuse to open, turn, or close.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Open, turn, close",
            "source": "Speakwell",
            "steps": [
              "Write one phrase for each job. Start from “The short version is…”, “What that means is…”, and “So the next step is…” if you need a model.",
              "Say them in order about a real topic.",
              "Replace any phrase you would not say out loud to someone you respect."
            ]
          }
        ]
      },
      {
        "kind": "checkpoint",
        "legacyDay": null,
        "category": "Confidence",
        "key": "6.checkpoint",
        "pillar": "Confidence",
        "title": "Fluency and expression",
        "focus": "Practice fluency and expression as separate drills.",
        "presentation": "This checkpoint returns to two drills from the old recap. Practice fluency, then expression, so each skill gets its own attention.",
        "exerciseDuration": "4 minutes",
        "durationSeconds": 240,
        "exercise": [
          "Drill 1: Fluency only.",
          "Talk for 2 minutes on a simple topic. Keep moving. If you get stuck, say what you are thinking in the moment.",
          "Drill 4: Smile and expression only.",
          "Speak for 2 minutes on a second topic. Let your face match the message.",
          "Review the first take for flow and the second for expression."
        ],
        "reflection": [
          "Which drill felt more natural: fluency or expression?",
          "Did you keep the second take about expression, or did you start editing the words?",
          "Which of the two will you repeat on its own?"
        ],
        "resources": [
          {
            "title": "Gestures and Body Language",
            "source": "Toastmasters International",
            "url": "https://www.toastmasters.org/resources/public-speaking-tips/gestures-and-body-language",
            "description": "Explore nonverbal delivery, including facial expression. Watch your recording on mute and notice whether your expression fits the message.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "Fluency, then expression",
            "source": "Speakwell",
            "steps": [
              "First take: talk for 2 minutes without stopping to edit. Fluency only.",
              "Second take: a different topic, with a face that matches the message. Expression only.",
              "Write one note for each take. Do not grade both skills on the same recording."
            ]
          }
        ]
      },
      {
        "kind": "capstone",
        "legacyDay": null,
        "category": "Confidence",
        "key": "6.capstone",
        "pillar": "Confidence",
        "title": "Talk using all pillars",
        "focus": "Give one short talk that uses every pillar on purpose.",
        "presentation": "This is the closing talk. You do not need to perform. You need one listener, one point, and a pass through each pillar. The linked article is about using rehearsal well. Prepare briefly, then speak.",
        "exerciseDuration": "5 minutes",
        "durationSeconds": 300,
        "exercise": [
          "Name the listener and the point.",
          "Organization: choose one framework and one signpost.",
          "Precision: replace one vague word and add one true specific.",
          "Conciseness: put the answer in the first sentence.",
          "Eloquence: mark one word to emphasize with volume, and one phrase that sounds like you.",
          "Relevance: cross out one line this listener does not need.",
          "Confidence: start with a phrase you trust, and let your expression match the message.",
          "Speak for up to 3 minutes. Then note which pillar you can hear."
        ],
        "reflection": [
          "Which pillar showed up without effort?",
          "Which pillar did you skip once you started talking?",
          "What will you practice next, and in which module?"
        ],
        "resources": [
          {
            "title": "Prep Talk",
            "source": "Toastmasters International",
            "url": "https://www.toastmasters.org/magazine/magazine-issues/2019/oct/prep-talk",
            "description": "Explore ways to make rehearsal time productive. Choose one preparation technique, then give one talk that uses every pillar.",
            "type": "Article"
          },
          {
            "type": "Practice card",
            "title": "One talk, six pillars",
            "source": "Speakwell",
            "steps": [
              "Write the listener and the point.",
              "Before you speak, mark one choice for each pillar: a framework, an exact word, a first-sentence answer, a word to emphasize, a line to skip, and your opening phrase.",
              "After the talk, circle the pillars you can hear on the recording."
            ]
          }
        ]
      }
    ]
  }
];

const legacyLesson = {
  "key": "legacy.6",
  "kind": "legacy",
  "legacyDay": 6,
  "pillar": null,
  "category": "Legacy recap",
  "title": "Integration & Recap",
  "displayTitle": "Integration & Recap (legacy)",
  "focus": "Isolate and reinforce micro-skills from Days 1-5.",
  "presentation": "Train one skill at a time to build automaticity before stacking everything together.",
  "exerciseDuration": "10-12 minutes total",
  "durationSeconds": 720,
  "exercise": [
    "Complete five 2-minute recordings.",
    "Drill 1: Fluency only.",
    "Drill 2: Volume variety only.",
    "Drill 3: No fillers only.",
    "Drill 4: Smile and expression only.",
    "Drill 5: Past-Present-Future structure only."
  ],
  "reflection": [
    "Which skill felt most natural?",
    "Which skill remains hardest?",
    "What should be your post-course continued drill focus?"
  ],
  "resources": [
    {
      "title": "Prep Talk",
      "source": "Toastmasters International",
      "url": "https://www.toastmasters.org/magazine/magazine-issues/2019/oct/prep-talk",
      "description": "Explore ways to make rehearsal time productive. Choose one preparation technique to use during your five-skill recap.",
      "type": "Article"
    },
    {
      "type": "Practice card",
      "title": "Your five-skill review sheet",
      "source": "Speakwell",
      "steps": [
        "Use the same topic for all five drills: “Something I recently learned.” Focus on fluency, volume, pauses, expression, then story structure.",
        "After each recording, write one observation about only that drill’s skill. This keeps your review focused.",
        "Choose your strongest skill and one to revisit. Save both in your reflection so you can compare them in a future session."
      ]
    }
  ]
};

const legacyDayToLessonKey = {
  "1": "6.1",
  "2": "4.1",
  "3": "3.2",
  "4": "6.2",
  "5": "1.1",
  "6": "legacy.6",
  "7": "3.1",
  "8": "5.1",
  "9": "1.2",
  "10": "1.3"
};

function curriculumLessons() {
  return modules.flatMap((module) => module.lessons);
}

function findLesson(key) {
  if (key === legacyLesson.key) return legacyLesson;
  return curriculumLessons().find((lesson) => lesson.key === key) || null;
}

function catalogDays() {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((day) => {
    const lesson = findLesson(legacyDayToLessonKey[day]);
    return {
      day,
      lessonKey: lesson.key,
      title: lesson.title,
      focus: lesson.focus,
      presentation: lesson.presentation,
      exerciseDuration: lesson.exerciseDuration,
      exercise: lesson.exercise,
      reflection: lesson.reflection,
    };
  });
}

module.exports = {
  catalogDays,
  corePracticeLoop,
  curriculumLessons,
  findLesson,
  legacyDayToLessonKey,
  legacyLesson,
  modules,
  pillars: modules.map((module) => module.pillar),
  speakingRubricCriteria,
};
