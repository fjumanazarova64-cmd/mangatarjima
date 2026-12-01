import unittest
from PIL import Image, ImageDraw, ImageFont
from app.pipeline.typeset import (
    calculate_luminance,
    get_text_and_stroke_colors,
    format_dialogue_case,
    fit_text_binary_search,
    typeset_bubble
)
from app.core.config import settings

class TestTypesetModule(unittest.TestCase):
    def test_luminance_and_contrast(self):
        # Oq fon -> yorug'lik 1.0 -> qora matn
        white_lum = calculate_luminance((255, 255, 255))
        self.assertGreater(white_lum, 0.55)
        text_color, _, _ = get_text_and_stroke_colors((255, 255, 255))
        self.assertEqual(text_color, "#1a1a1a")

        # Qora fon -> yorug'lik 0.0 -> oq matn
        black_lum = calculate_luminance((0, 0, 0))
        self.assertLess(black_lum, 0.55)
        text_color, _, _ = get_text_and_stroke_colors((15, 15, 15))
        self.assertEqual(text_color, "#ffffff")

        # Asl rangni moslashtirish (Color Harmonization: qizil matn)
        custom_red = (220, 38, 38)
        color_res, _, _ = get_text_and_stroke_colors((255, 255, 255), sampled_text_color=custom_red)
        self.assertEqual(color_res, "#dc2626")

    def test_dialogue_case(self):
        # Oddiy gap: birinchi harf katta
        self.assertEqual(format_dialogue_case("salom, do'stim!"), "Salom, do'stim!")
        # Qichqiriq: KATTA HARFLARDA
        self.assertEqual(format_dialogue_case("to'xta!!"), "TO'XTA!!")
        self.assertEqual(format_dialogue_case("qoching!", is_shout=True), "QOCHING!")

    def test_binary_search_and_wrap(self):
        img = Image.new("RGB", (300, 300), (255, 255, 255))
        draw = ImageDraw.Draw(img)
        text = "Otam mendan oldin yetib kelishini bilardim!"
        max_w, max_h = 160, 100

        font, lines = fit_text_binary_search(
            draw, text, max_w, max_h, settings.DEFAULT_FONT, min_size=14, max_size=32
        )

        self.assertGreaterEqual(len(lines), 2)
        # Barcha qatorlar kenglikka sig'ishi kerak
        for l in lines:
            bbox = draw.textbbox((0, 0), l, font=font)
            self.assertLessEqual(bbox[2] - bbox[0], max_w + 2)

    def test_uzbek_latin_chars_typeset(self):
        # oʻ, gʻ, sh, ch, ʼ belgilari bilan to'liq pufakchaga chizish
        img = Image.new("RGB", (400, 400), (255, 255, 255))
        draw = ImageDraw.Draw(img)
        uzbek_text = "Nima boʻlishidan qatʼi nazar, oʻgʻlimni himoya qilaman!"
        
        success = typeset_bubble(
            draw,
            uzbek_text,
            bbox=(50, 50, 220, 150),
            bg_color=(255, 255, 255),
            is_narration=False
        )
        self.assertTrue(success)

if __name__ == "__main__":
    unittest.main()
