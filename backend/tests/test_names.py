from pied_piper.names import normalize_name


def test_lowercase_without_accents_or_punctuation():
    assert normalize_name("Então, Brilha!") == "entao brilha"


def test_collapses_spaces_and_trims():
    assert normalize_name("  Bloco   do Pirulito ") == "bloco do pirulito"


def test_variants_of_the_same_name_match():
    assert normalize_name("SBC Samba, bobagem e cerveja") == normalize_name(
        "Sbc samba bobagem e Cerveja"
    )
