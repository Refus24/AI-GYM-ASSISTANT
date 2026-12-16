# PyInstaller spec: one-file desktop build (backend + model + web app).
# Build:  cd app && npx expo export --platform web && cd .. && pyinstaller tools/desktop/ai-gym-assistant.spec
from pathlib import Path
from PyInstaller.utils.hooks import collect_submodules

ROOT = Path(SPECPATH).parent.parent

a = Analysis(
    [str(ROOT / "tools" / "desktop" / "launcher.py")],
    pathex=[str(ROOT)],
    datas=[
        (str(ROOT / "app" / "dist"), "app/dist"),
        (str(ROOT / "data" / "catalogue"), "data/catalogue"),
        (str(ROOT / "data" / "model" / "coach_model.joblib"), "data/model"),
    ],
    hiddenimports=collect_submodules("server.api") + collect_submodules("server.coach") + collect_submodules("uvicorn") + collect_submodules("sklearn.ensemble")
                  + collect_submodules("sklearn.tree") + ["sklearn.compose", "sklearn.pipeline", "sklearn.preprocessing"],
    excludes=["matplotlib", "IPython", "notebook", "pytest", "tkinter"],
)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, a.binaries, a.datas, name="AI-Gym-Assistant", console=True, upx=False)
