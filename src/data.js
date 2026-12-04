// Previsit content: sensory channels, visit templates, supports and card statements.
// Plain language on purpose. Nothing here is medical advice.

export const CHANNELS = [
  { id: 'sound', name: 'Sound', hint: 'Noise, sudden sounds, many voices, machines' },
  { id: 'light', name: 'Light', hint: 'Bright, flickering or glaring light' },
  { id: 'crowd', name: 'People nearby', hint: 'Crowds, queues, people close to you' },
  { id: 'touch', name: 'Touch', hint: 'Being touched, textures, pressure, temperature' },
  { id: 'smell', name: 'Smell and taste', hint: 'Strong smells, products, tastes in your mouth' },
  { id: 'waiting', name: 'Waiting and the unknown', hint: 'Waiting without knowing how long, plans that change' },
  { id: 'talk', name: 'Talking', hint: 'Small talk, questions, explaining yourself' },
];

// How strongly a step uses a channel.
export const LOADS = ['None', 'Low', 'Medium', 'High'];

// How much a channel bothers the person. Index = sensitivity 0..3.
export const SENSITIVITY = ['Rarely', 'Sometimes', 'Often', 'Almost always'];

export const ENERGY = [
  { id: 'low', name: 'Low', hint: 'Things will feel one level harder than usual' },
  { id: 'usual', name: 'Usual', hint: 'A normal day for me' },
  { id: 'good', name: 'Good', hint: 'I have more room than usual today' },
];

// Load order in every step: sound, light, crowd, touch, smell, waiting, talk.
const L = (sound, light, crowd, touch, smell, waiting, talk) => ({ sound, light, crowd, touch, smell, waiting, talk });

export const TEMPLATES = [
  {
    id: 'dentist',
    title: 'Dentist check-up',
    place: 'Dental clinic',
    steps: [
      { title: 'Getting there and finding the door', what: 'Travel, then look for the clinic entrance and the right floor.', minutes: 15, load: L(1, 1, 1, 0, 0, 1, 0) },
      { title: 'Front desk', what: 'Say your name and appointment time. You may be asked to fill in a form.', minutes: 5, load: L(1, 1, 1, 0, 0, 1, 2) },
      { title: 'Waiting room', what: 'Sit and wait until your name is called. There may be a TV or music.', minutes: 15, load: L(2, 1, 2, 0, 1, 3, 0) },
      { title: 'In the chair', what: 'The chair tilts back. A bright lamp is above your face. The dentist wears gloves and looks in your mouth.', minutes: 10, load: L(1, 3, 1, 3, 2, 1, 1) },
      { title: 'Cleaning', what: 'Buzzing and scraping tools on your teeth, water spray and suction. A gritty taste.', minutes: 15, load: L(3, 2, 1, 3, 2, 1, 0) },
      { title: 'Results and next visit', what: 'The dentist tells you what they found and may book another visit.', minutes: 5, load: L(0, 1, 0, 0, 0, 1, 2) },
      { title: 'Paying and leaving', what: 'Pay at the desk and walk out.', minutes: 5, load: L(1, 1, 1, 0, 0, 1, 1) },
    ],
  },
  {
    id: 'haircut',
    title: 'Haircut',
    place: 'Hair salon or barber',
    steps: [
      { title: 'Arriving', what: 'Say your name or that you would like a haircut. Music is often playing.', minutes: 5, load: L(2, 1, 1, 0, 1, 1, 1) },
      { title: 'Waiting', what: 'Sit until a chair is free. Other people are having their hair cut.', minutes: 10, load: L(2, 1, 1, 0, 2, 2, 0) },
      { title: 'Cape and hair wash', what: 'A cape goes around your neck. Your head is washed in a sink, with water and fingers on your scalp.', minutes: 10, load: L(1, 1, 1, 3, 2, 0, 0) },
      { title: 'The cut', what: 'Scissors or clippers near your ears. Hair falls on your face and neck. The stylist may chat.', minutes: 20, load: L(2, 1, 1, 3, 1, 1, 2) },
      { title: 'Drying', what: 'A loud hair dryer with hot air close to your head.', minutes: 5, load: L(3, 0, 1, 2, 1, 0, 0) },
      { title: 'Paying and leaving', what: 'Pay at the desk. You may be asked if you like the result.', minutes: 5, load: L(1, 1, 1, 0, 0, 1, 2) },
    ],
  },
  {
    id: 'blood',
    title: 'Blood test',
    place: 'Clinic or hospital lab',
    steps: [
      { title: 'Check-in', what: 'Show your ID or form at the desk and take a number.', minutes: 5, load: L(1, 2, 2, 0, 1, 1, 2) },
      { title: 'Waiting for your number', what: 'Watch the screen or listen for your number. You cannot know exactly when it comes.', minutes: 20, load: L(1, 2, 2, 0, 1, 3, 0) },
      { title: 'Sitting down and the arm strap', what: 'Roll up your sleeve. A tight band goes around your upper arm and the skin is wiped cold.', minutes: 3, load: L(0, 2, 1, 3, 2, 1, 1) },
      { title: 'The needle', what: 'A short sharp feeling. It usually takes less than a minute. You can look away.', minutes: 2, load: L(0, 1, 1, 3, 1, 1, 0) },
      { title: 'Cotton and pressing', what: 'Press cotton or a plaster on the spot for a few minutes.', minutes: 5, load: L(0, 1, 1, 2, 0, 1, 0) },
      { title: 'Leaving', what: 'You may be told when the results will be ready.', minutes: 5, load: L(1, 1, 1, 0, 0, 0, 1) },
    ],
  },
  {
    id: 'interview',
    title: 'Job interview in person',
    place: 'Office',
    steps: [
      { title: 'Arriving and reception', what: 'Tell the receptionist your name and who you are meeting.', minutes: 5, load: L(1, 2, 1, 0, 0, 1, 2) },
      { title: 'Waiting', what: 'Wait in a lobby. You may not know who will come to get you.', minutes: 10, load: L(1, 2, 1, 0, 0, 3, 0) },
      { title: 'Hello and handshake', what: 'People introduce themselves. Someone may offer a handshake.', minutes: 3, load: L(1, 1, 2, 2, 0, 1, 3) },
      { title: 'Their questions', what: 'Questions about you, your experience and how you work.', minutes: 30, load: L(0, 2, 1, 0, 0, 2, 3) },
      { title: 'Your questions', what: 'You are usually asked if you have any questions.', minutes: 5, load: L(0, 2, 1, 0, 0, 1, 2) },
      { title: 'Saying goodbye', what: 'They tell you what happens next and walk you out.', minutes: 3, load: L(1, 1, 1, 1, 0, 1, 2) },
    ],
  },
  {
    id: 'class',
    title: 'First day in a new class',
    place: 'School or college',
    steps: [
      { title: 'Finding the room', what: 'Busy corridors. Check the room number on your timetable.', minutes: 10, load: L(2, 1, 3, 1, 0, 1, 0) },
      { title: 'Choosing a seat', what: 'Pick a seat. Seats near the door or wall are often easier.', minutes: 3, load: L(2, 1, 2, 0, 0, 2, 0) },
      { title: 'Introductions', what: 'The teacher may ask everyone to say their name and something about themselves.', minutes: 10, load: L(1, 1, 2, 0, 0, 2, 3) },
      { title: 'The lesson', what: 'Listening, slides, notes. The teacher may ask questions.', minutes: 40, load: L(1, 2, 2, 0, 0, 1, 1) },
      { title: 'Group work', what: 'Working with people you do not know yet. Noise from other groups.', minutes: 20, load: L(3, 1, 2, 0, 0, 1, 3) },
      { title: 'Break and leaving', what: 'Everyone moves at once. Corridors fill up.', minutes: 10, load: L(3, 1, 3, 1, 1, 0, 1) },
    ],
  },
  {
    id: 'airport',
    title: 'Airport security',
    place: 'Airport',
    steps: [
      { title: 'Queue', what: 'A long line between barriers. Announcements on speakers.', minutes: 20, load: L(2, 2, 3, 1, 0, 3, 0) },
      { title: 'Boarding pass check', what: 'Show your boarding pass and ID. Staff may ask a question.', minutes: 2, load: L(1, 2, 2, 0, 0, 1, 2) },
      { title: 'Trays', what: 'Put your bag, jacket, liquids and laptop in plastic trays. People behind you wait.', minutes: 5, load: L(2, 2, 3, 1, 0, 2, 1) },
      { title: 'Scanner', what: 'Walk through or stand in a scanner with arms up. It may beep.', minutes: 2, load: L(2, 2, 2, 0, 0, 2, 1) },
      { title: 'Possible pat-down', what: 'Staff may check you with their hands. You can ask for a private room.', minutes: 3, load: L(1, 2, 2, 3, 1, 2, 2) },
      { title: 'Repacking', what: 'Collect your things from the trays and move away from the belt.', minutes: 5, load: L(2, 2, 3, 1, 0, 1, 0) },
    ],
  },
  {
    id: 'supermarket',
    title: 'Supermarket at a busy time',
    place: 'Supermarket',
    steps: [
      { title: 'Entrance and trolleys', what: 'Automatic doors, trolleys, people coming in and out.', minutes: 3, load: L(2, 2, 2, 1, 1, 0, 0) },
      { title: 'Aisles', what: 'Bright lights, music, announcements, people reaching past you.', minutes: 20, load: L(2, 3, 3, 1, 2, 1, 0) },
      { title: 'Finding what is missing', what: 'An item is not where you expected. You may need to ask staff.', minutes: 5, load: L(1, 2, 2, 0, 0, 2, 2) },
      { title: 'Checkout queue', what: 'Wait in line. Beeping scanners. The cashier may chat.', minutes: 10, load: L(3, 2, 3, 0, 0, 3, 1) },
      { title: 'Packing and paying', what: 'Pack quickly while the next person waits. Card machine beeps.', minutes: 5, load: L(2, 2, 2, 1, 0, 1, 1) },
    ],
  },
];

// Supports per channel. 'do' = something you can do; 'ask' = something you can ask for (goes on a card).
export const SUPPORTS = {
  sound: [
    { kind: 'do', text: 'Bring ear defenders, earplugs or noise-cancelling headphones.' },
    { kind: 'do', text: 'Book the first or last slot of the day, when it is usually quieter.' },
    { kind: 'ask', text: 'Could you tell me before any loud noise starts?' },
    { kind: 'ask', text: 'Is there a quieter place where I can wait?' },
  ],
  light: [
    { kind: 'do', text: 'Bring sunglasses or a cap with a brim.' },
    { kind: 'ask', text: 'Could the light above me be dimmed or turned away from my eyes?' },
  ],
  crowd: [
    { kind: 'do', text: 'Arrive on time rather than early, so you spend less time among people.' },
    { kind: 'ask', text: 'Could I wait outside? Please call or text me when it is my turn.' },
    { kind: 'ask', text: 'Could I sit near the door or by a wall?' },
  ],
  touch: [
    { kind: 'do', text: 'Wear soft clothes without tags or tight cuffs.' },
    { kind: 'ask', text: 'Please tell me before you touch me, and what you will do.' },
    { kind: 'ask', text: 'If I raise my hand, please stop for a moment.' },
  ],
  smell: [
    { kind: 'do', text: 'Bring something with a smell you like, such as a scarf or lip balm.' },
    { kind: 'ask', text: 'Could you use an unscented product, if you have one?' },
  ],
  waiting: [
    { kind: 'do', text: 'Bring something to do while you wait: music, a game, a fidget.' },
    { kind: 'do', text: 'Use the waiting timer in Go mode to see how long you have waited.' },
    { kind: 'ask', text: 'About how long will I wait? Please tell me if that changes.' },
  ],
  talk: [
    { kind: 'do', text: 'Write down what you want to say before you go. Your cards can say it for you.' },
    { kind: 'ask', text: 'Could you write down the important parts for me?' },
    { kind: 'ask', text: 'Please ask one question at a time and give me time to answer.' },
  ],
};

// Statements for the "About me" card. None are chosen by default: the person decides what to share.
export const ABOUT_ME = [
  { id: 'autistic', text: 'I am autistic.' },
  { id: 'adhd', text: 'I have ADHD.' },
  { id: 'sensory', text: 'I am very sensitive to sound, light or touch.' },
  { id: 'anxiety', text: 'New places make me anxious.' },
  { id: 'eyes', text: 'I may not look at you. I am still listening.' },
  { id: 'one', text: 'Please give me one instruction at a time.' },
  { id: 'write', text: 'Please write important information down.' },
  { id: 'break', text: 'I may need a short break. I will come back.' },
  { id: 'speech', text: 'Sometimes I cannot speak. I understand you, and I can type or point.' },
  { id: 'touch', text: 'Please tell me before you touch me.' },
];

export const QUICK_CARDS = [
  { id: 'break', title: 'I need a break', text: 'I need a short break. I will come back in a few minutes.' },
  { id: 'nospeech', title: 'I cannot talk right now', text: 'I cannot talk right now. I can understand you. Please give me a moment, or let me type my answer.' },
  { id: 'slower', title: 'Please slow down', text: 'Please speak slowly and tell me one thing at a time.' },
];
