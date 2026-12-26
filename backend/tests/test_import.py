import pytest
from conftest import feature
from sqlalchemy import text

from pied_piper.importer import Importer
from pied_piper.main import build_system


@pytest.fixture
async def system(settings):
    system = build_system(settings, with_scheduler=False)
    async with system:
        yield system


async def count(system, table, where="true"):
    async with system.get_component("database").session() as session:
        return (
            await session.execute(text(f"SELECT count(*) FROM {table} WHERE {where}"))
        ).scalar_one()


async def test_import_stores_a_snapshot_with_blocos_and_desfiles(system, write_source):
    write_source([feature(1, "Então, Brilha!"), feature(2, "Bloco do Pirulito", time="16:00")])
    result = await system.get_component("importer").run_import()

    assert result.desfile_count == 2
    assert not result.unchanged
    assert await count(system, "snapshot", "status = 'ok'") == 1
    assert await count(system, "bloco") == 2
    assert await count(system, "desfile") == 2


async def test_reimporting_the_same_data_adds_a_snapshot_but_no_duplicate_blocos(system):
    importer: Importer = system.get_component("importer")
    first = await importer.run_import()
    second = await importer.run_import()

    assert not first.unchanged and second.unchanged
    assert await count(system, "snapshot", "status = 'ok'") == 2
    assert await count(system, "bloco") == 1  # one Bloco, matched by normalized name
    assert await count(system, "desfile") == 2  # one row per Snapshot, older Snapshots are kept


async def test_a_renamed_spelling_is_still_the_same_bloco(system, write_source):
    importer: Importer = system.get_component("importer")
    write_source([feature(1, "Então, Brilha!")])
    await importer.run_import()
    write_source([feature(1, "ENTAO BRILHA")])
    await importer.run_import()

    assert await count(system, "bloco") == 1
    async with system.get_component("database").session() as session:
        name = (await session.execute(text("SELECT name FROM bloco"))).scalar_one()
    assert name == "ENTAO BRILHA"  # the most recent spelling


async def test_an_empty_download_fails_and_keeps_the_last_good_data(system, write_source):
    importer: Importer = system.get_component("importer")
    await importer.run_import()
    write_source([])

    with pytest.raises(ValueError, match="no Desfiles"):
        await importer.run_import()

    assert await count(system, "snapshot", "status = 'failed'") == 1
    assert await count(system, "snapshot", "status = 'ok'") == 1


async def test_a_suspiciously_small_download_is_refused(system, write_source):
    importer: Importer = system.get_component("importer")
    write_source([feature(i, f"Bloco {i}") for i in range(10)])
    await importer.run_import()
    write_source([feature(1, "Bloco 1")])  # 1 of 10 is below the 50% guard

    with pytest.raises(ValueError, match="last good import"):
        await importer.run_import()


async def test_is_due_until_a_good_import_exists(system):
    importer: Importer = system.get_component("importer")
    assert await importer.is_due()
    await importer.run_import()
    assert not await importer.is_due()


async def test_import_updates_metrics(system):
    await system.get_component("importer").run_import()
    body = system.get_component("metrics").get_status()
    assert "last_import_success_timestamp_seconds" in body["collectors"]
