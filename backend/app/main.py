from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum

from app.api.routes import router
from app.core.config import Settings, get_settings
from app.core.logging import configure_logging


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    cfg.require_upload_token_secret()
    configure_logging(cfg.log_level)

    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "Digital authenticity investigation laboratory combining EXIF/XMP metadata extraction, "
            "C2PA Content Credentials verification (c2patool v0.29.1), SHA-256 file integrity, "
            "and opt-in experimental Hugging Face AI image detection."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Analysis-Token"],
    )

    app.include_router(router)
    return app


app = create_app()
handler = Mangum(app, lifespan="off", api_gateway_base_path=get_settings().api_gateway_base_path)
