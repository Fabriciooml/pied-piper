"""Run one import by hand: `uv run python -m pied_piper.import_now`. Useful for the first import."""

import asyncio
import logging

from pied_piper.main import build_system
from pied_piper.settings import load_settings


async def main() -> None:
    logging.basicConfig(level=logging.INFO)
    # Without the scheduler, which would start an import of its own.
    system = build_system(load_settings(), with_scheduler=False)
    async with system:
        result = await system.get_component("importer").run_import()
    print(result)


if __name__ == "__main__":
    asyncio.run(main())
