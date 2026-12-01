import unittest
from app.pipeline.filter import (
    is_blacklist_text,
    is_garbage_text,
    filter_page_blocks,
    is_already_uzbek
)

class TestFilterModule(unittest.TestCase):
    def test_blacklist_text(self):
        self.assertTrue(is_blacklist_text("Read more at luacomic.org!"))
        self.assertTrue(is_blacklist_text("Join our discord: dsc.gg/manga"))
        self.assertTrue(is_blacklist_text("Translated by Team_A - Support us on Patreon"))
        self.assertTrue(is_blacklist_text("Bizni qo'llab-quvvatlang t.me/mangauz"))
        self.assertFalse(is_blacklist_text("I will definitely protect everyone!"))

    def test_garbage_text(self):
        # Low confidence (< 0.60)
        self.assertTrue(is_garbage_text("Real text", confidence=0.45))
        self.assertFalse(is_garbage_text("Real text", confidence=0.85))
        
        # Allowed short expressions (?, !, ...)
        self.assertFalse(is_garbage_text("?", confidence=0.9))
        self.assertFalse(is_garbage_text("!", confidence=0.9))
        self.assertFalse(is_garbage_text("...", confidence=0.9))
        self.assertFalse(is_garbage_text("?!", confidence=0.9))
        
        # Multi-language manga text (Japanese, Korean, Chinese, Russian)
        self.assertFalse(is_garbage_text("これは何の力だ？！ありえない！", confidence=0.9))
        self.assertFalse(is_garbage_text("이게 대체 무슨 힘이지?! 말도 안 돼!", confidence=0.9))
        self.assertFalse(is_garbage_text("这到底是什么力量？！不可能！", confidence=0.9))
        self.assertFalse(is_garbage_text("Что это за сила?! Не может быть!", confidence=0.9))
        self.assertTrue(is_garbage_text("/", confidence=0.9))
        
        # Jumbled random letter fragments
        self.assertTrue(is_garbage_text("7s 7 NW No « WJ", confidence=0.9))
        self.assertTrue(is_garbage_text("v a M D S a", confidence=0.9))

    def test_already_uzbek(self):
        self.assertTrue(is_already_uzbek("Men seni albatta himoya qilaman!"))
        self.assertTrue(is_already_uzbek("Bu qanday kuch o'zi?"))
        self.assertFalse(is_already_uzbek("I knew father would beat me to it!"))
        self.assertFalse(is_already_uzbek("You know who sent me here, and you still say that?!"))
        self.assertFalse(is_already_uzbek("And it was my grandmother who sent me to this cold mansion!"))

    def test_filter_page_blocks_ad_page(self):
        # Sahifa 80% reklamadan iborat
        ad_blocks = [
            {"text": "Visit our website https://luascans.com for free chapters", "confidence": 0.95},
            {"text": "Join our Discord dsc.gg/luascan", "confidence": 0.95},
            {"text": "Support us on Patreon and follow t.me/luacomic", "confidence": 0.95},
            {"text": "Hello", "confidence": 0.95}
        ]
        valid, remove_only, is_ad_page = filter_page_blocks(ad_blocks)
        self.assertTrue(is_ad_page)
        self.assertEqual(len(remove_only), 3)

    def test_filter_page_blocks_normal_page(self):
        # Oddiy sahifa
        blocks = [
            {"text": "I knew father would beat me to it!", "confidence": 0.92},
            {"text": "That's so unfair, master!", "confidence": 0.88},
            {"text": "dsc.gg/watermark", "confidence": 0.95},  # Bitta watermark
            {"text": "x", "confidence": 0.9}  # Axlat
        ]
        valid, remove_only, is_ad_page = filter_page_blocks(blocks)
        self.assertFalse(is_ad_page)
        self.assertEqual(len(valid), 2)
        self.assertEqual(len(remove_only), 1)
        self.assertEqual(valid[0]["text"], "I knew father would beat me to it!")
        self.assertEqual(remove_only[0]["text"], "dsc.gg/watermark")

if __name__ == "__main__":
    unittest.main()
