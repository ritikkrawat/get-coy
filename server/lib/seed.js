// Deterministic mock data. `likesMe` is SERVER-ONLY and never leaves lib/service.js.
const NAMES = ["Aarav","Ananya","Vivaan","Diya","Aditya","Isha","Kabir","Meera","Rohan","Saanvi","Arjun","Kiara","Dev","Riya","Ishaan","Tara","Neil","Priya","Yash","Naina","Karan","Zoya","Vihaan","Anika","Reyansh","Myra","Sahil","Avni","Dhruv","Pooja","Manav","Sara","Veer","Nisha","Krish","Aisha"];
const PLACES = ["IIT Delhi","DU North Campus","Gurgaon","Noida","Ashoka University","Mumbai","Bengaluru","Pune","Jaipur","Chandigarh","BITS Pilani","Hyderabad"];
const INTERESTS = ["Cricket","Coffee","Indie music","Trekking","Photography","Stand-up comedy","Anime","Gaming","Cooking","Football","Poetry","Startups","Cinema","Yoga","Travel","Reading","Dancing","Street food"];
const BIOS = [
  "Will trade playlist recommendations for chai.",
  "Probably overthinking this bio.",
  "Weekend trekker, weekday coder.",
  "Ask me about my favourite underrated movie.",
  "Here for good conversation and better food.",
  "Introvert with extrovert snacks.",
  "Always down for a late-night maggi run.",
  "Professional procrastinator, amateur photographer.",
];

export const PROFILES = NAMES.map((name, i) => ({
  name,
  age: 19 + (i % 8),
  photo: `https://picsum.photos/seed/coy-${i + 1}/600/800`,
  bio: BIOS[i % BIOS.length],
  place: PLACES[i % PLACES.length],
  interests: [0, 5, 11].map((k) => INTERESTS[(i * 3 + k) % INTERESTS.length]),
  // 7 of 36 already like the user, spread across the list.
  likesMe: i % 5 === 2,
}));
