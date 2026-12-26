"""Create an Admin account: `python -m pied_piper.create_admin <username>` (asks for the password).

This is how the first Admin comes to exist; every other account comes from an Invite.
In the cluster: kubectl -n pied-piper exec -it deploy/pied-piper -- python -m pied_piper.create_admin <username>
"""

import asyncio
import getpass
import sys

from pied_piper.main import build_system
from pied_piper.settings import load_settings


async def main(username: str, password: str) -> None:
    system = build_system(load_settings(), with_scheduler=False)
    async with system:
        account = await system.get_component("accounts").create_account(
            username, password, is_admin=True
        )
    print(f"Admin '{account.username}' created")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python -m pied_piper.create_admin <username>")
    first = getpass.getpass("Senha: ")
    if first != getpass.getpass("Repita a senha: "):
        sys.exit("As senhas não coincidem")
    if len(first) < 8:
        sys.exit("A senha precisa de pelo menos 8 caracteres")
    asyncio.run(main(sys.argv[1], first))
