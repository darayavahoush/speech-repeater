"""Hindi/Kannada text for the fixed English feedback strings in scorer.py and data.py.

Looked up before falling back to Google Translate, so these never show up in
English when Google is slow or rate-limiting, and cost no network round trip.
"""

STATIC_TRANSLATIONS = {
    "hindi": {
        "Press both lips together firmly before starting the sound.": "आवाज़ शुरू करने से पहले दोनों होंठ अच्छे से मिलाओ।",
        "Curl your tongue tip toward the roof of your mouth.": "जीभ की नोक को तालू की तरफ़ मोड़ो।",
        "Keep your tongue behind your teeth, not between them.": "जीभ को दाँतों के पीछे रखो, बीच में नहीं।",
        "Let the back of your tongue touch the roof of your mouth.": "जीभ का पिछला हिस्सा तालू से लगाओ।",
        "Place your tongue tip just behind your top feet.": "जीभ की नोक ऊपर के दाँतों के ठीक पीछे रखो।",
        "Start the sound from the back of your throat.": "आवाज़ गले के पिछले हिस्से से शुरू करो।",
        "Round your lips and push air over your tongue.": "होंठ गोल करो और जीभ के ऊपर से हवा छोड़ो।",
        "Touch the roof of your mouth then release the air.": "जीभ तालू से लगाओ, फिर हवा छोड़ो।",
        "Put your tongue gently between your teeth.": "जीभ को धीरे से दाँतों के बीच रखो।",
        "Touch your top teeth to your bottom lip and blow air.": "ऊपर के दाँत नीचे के होंठ से लगाओ और हवा छोड़ो।",
        "Touch your top teeth to your bottom lip and use your voice.": "ऊपर के दाँत नीचे के होंठ से लगाओ और आवाज़ निकालो।",
        "Make the same shape as S but turn your voice on.": "मुँह स जैसा रखो, पर आवाज़ के साथ बोलो।",
        "Take a deep breath and try again slowly.": "गहरी साँस लो और धीरे से फिर कोशिश करो।",
        "Good try! Keep practising this sound.": "अच्छी कोशिश! इस आवाज़ का अभ्यास करते रहो।",
        "Try speaking a little louder. Pretend you are talking to someone across the room.": "थोड़ा ज़ोर से बोलो। सोचो कि कमरे के दूसरी तरफ़ किसी से बात कर रहे हो।",
        "Great energy. Try speaking a little softer now.": "बहुत बढ़िया जोश! अब थोड़ा धीमी आवाज़ में बोलो।",
        "Slow down a little. Take it one sound at a time.": "थोड़ा धीरे बोलो। एक बार में एक आवाज़।",
        "Good try. Now let the sounds flow together more smoothly.": "अच्छी कोशिश। अब सारी आवाज़ें एक साथ मिलाकर बोलो।",
        "Take a breath and try again. Make sure your voice is nice and clear.": "साँस लो और फिर कोशिश करो। आवाज़ साफ़ रखो।",
        "Try to keep your voice steady and smooth, like a long smooth train track.": "आवाज़ को एक जैसा रखो, लंबी सीधी रेल की पटरी की तरह।",
    },
    "kannada": {
        "Press both lips together firmly before starting the sound.": "ಧ್ವನಿ ಶುರು ಮಾಡುವ ಮೊದಲು ಎರಡೂ ತುಟಿಗಳನ್ನು ಸೇರಿಸು.",
        "Curl your tongue tip toward the roof of your mouth.": "ನಾಲಿಗೆಯ ತುದಿಯನ್ನು ಅಂಗುಳಿನ ಕಡೆಗೆ ಮಡಚು.",
        "Keep your tongue behind your teeth, not between them.": "ನಾಲಿಗೆಯನ್ನು ಹಲ್ಲುಗಳ ಹಿಂದೆ ಇಡು, ನಡುವೆ ಅಲ್ಲ.",
        "Let the back of your tongue touch the roof of your mouth.": "ನಾಲಿಗೆಯ ಹಿಂಭಾಗವನ್ನು ಅಂಗುಳಿಗೆ ತಾಗಿಸು.",
        "Place your tongue tip just behind your top feet.": "ನಾಲಿಗೆಯ ತುದಿಯನ್ನು ಮೇಲಿನ ಹಲ್ಲುಗಳ ಹಿಂದೆ ಇಡು.",
        "Start the sound from the back of your throat.": "ಧ್ವನಿಯನ್ನು ಗಂಟಲಿನ ಹಿಂಭಾಗದಿಂದ ಶುರು ಮಾಡು.",
        "Round your lips and push air over your tongue.": "ತುಟಿಗಳನ್ನು ದುಂಡಗೆ ಮಾಡಿ ನಾಲಿಗೆಯ ಮೇಲಿಂದ ಗಾಳಿ ಬಿಡು.",
        "Touch the roof of your mouth then release the air.": "ನಾಲಿಗೆಯನ್ನು ಅಂಗುಳಿಗೆ ತಾಗಿಸಿ, ನಂತರ ಗಾಳಿ ಬಿಡು.",
        "Put your tongue gently between your teeth.": "ನಾಲಿಗೆಯನ್ನು ಮೆಲ್ಲಗೆ ಹಲ್ಲುಗಳ ನಡುವೆ ಇಡು.",
        "Touch your top teeth to your bottom lip and blow air.": "ಮೇಲಿನ ಹಲ್ಲುಗಳನ್ನು ಕೆಳತುಟಿಗೆ ತಾಗಿಸಿ ಗಾಳಿ ಊದು.",
        "Touch your top teeth to your bottom lip and use your voice.": "ಮೇಲಿನ ಹಲ್ಲುಗಳನ್ನು ಕೆಳತುಟಿಗೆ ತಾಗಿಸಿ ಧ್ವನಿ ಮಾಡು.",
        "Make the same shape as S but turn your voice on.": "ಸ ಹೇಳುವ ಹಾಗೆ ಬಾಯಿ ಇಡು, ಆದರೆ ಧ್ವನಿ ಸೇರಿಸು.",
        "Take a deep breath and try again slowly.": "ದೀರ್ಘವಾಗಿ ಉಸಿರು ತೆಗೆದುಕೊಂಡು ನಿಧಾನವಾಗಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.",
        "Good try! Keep practising this sound.": "ಒಳ್ಳೆಯ ಪ್ರಯತ್ನ! ಈ ಧ್ವನಿಯನ್ನು ಅಭ್ಯಾಸ ಮಾಡುತ್ತಿರು.",
        "Try speaking a little louder. Pretend you are talking to someone across the room.": "ಸ್ವಲ್ಪ ಜೋರಾಗಿ ಮಾತಾಡು. ಕೋಣೆಯ ಆ ಕಡೆ ಇರುವವರ ಜೊತೆ ಮಾತಾಡುವ ಹಾಗೆ.",
        "Great energy. Try speaking a little softer now.": "ತುಂಬಾ ಉತ್ಸಾಹ! ಈಗ ಸ್ವಲ್ಪ ಮೆಲ್ಲಗೆ ಮಾತಾಡು.",
        "Slow down a little. Take it one sound at a time.": "ಸ್ವಲ್ಪ ನಿಧಾನವಾಗಿ. ಒಂದು ಸಲಕ್ಕೆ ಒಂದು ಧ್ವನಿ.",
        "Good try. Now let the sounds flow together more smoothly.": "ಒಳ್ಳೆಯ ಪ್ರಯತ್ನ. ಈಗ ಧ್ವನಿಗಳನ್ನು ಒಟ್ಟಿಗೆ ಸೇರಿಸಿ ಹೇಳು.",
        "Take a breath and try again. Make sure your voice is nice and clear.": "ಉಸಿರು ತೆಗೆದುಕೊಂಡು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು. ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿರಲಿ.",
        "Try to keep your voice steady and smooth, like a long smooth train track.": "ಧ್ವನಿಯನ್ನು ಒಂದೇ ತರಹ ಇಡು, ಉದ್ದನೆಯ ರೈಲು ಹಳಿಯ ಹಾಗೆ.",
    },
}
