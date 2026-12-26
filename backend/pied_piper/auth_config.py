"""Settings object handed to fastapi-component's JWTAuth (it reads these attribute names)."""

from python_components import Component

from pied_piper.settings import Settings


class AuthConfig(Component):
    def __init__(self, settings: Settings) -> None:
        super().__init__()
        self.JWT_SECRET_KEY = settings.jwt_secret
        self.JWT_ACCESS_TOKEN_TTL_MINUTES = 15
        self.JWT_REFRESH_TOKEN_TTL_DAYS = 30

    def start(self) -> None:
        pass

    def shutdown(self) -> None:
        pass
