from conftest import feature

from pied_piper.source import parse_feature, parse_features


def test_parse_feature_converts_pbh_fields():
    record = parse_feature(feature(name=" Bloco Exemplo "))
    assert record.bloco == "Bloco Exemplo"
    assert record.date == "2026-02-14"
    assert record.address == "Avenida Afonso Pena, 1377"
    assert (record.lat, record.lng) == (-19.92, -43.93)


def test_parse_feature_without_number_or_neighborhood():
    record = parse_feature(feature(NUMERO_IMOVEL=None, NOME_BAIRRO_POPULAR=None))
    assert record.address == "Avenida Afonso Pena"
    assert record.neighborhood == ""


def test_features_without_geometry_are_skipped_and_the_rest_sorted():
    no_geometry = {"properties": feature()["properties"], "geometry": None}
    records = parse_features(
        [
            feature(1, time="16:00"),
            no_geometry,
            feature(2, time="09:00"),
            feature(3, date="13/02/2026", time="20:00"),
        ]
    )
    assert [r.pbh_id for r in records] == [3, 2, 1]
