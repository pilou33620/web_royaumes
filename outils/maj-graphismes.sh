#!/usr/bin/env bash
# Les graphismes de ce jeu viennent de la bibliothèque de web_engine_3D (son dossier lib/) : ne pas les modifier ici, mais dans
# web_engine_3D (src/, puis npm run lib).
#   outils/maj-graphismes.sh [réf]       met à jour le dossier des graphismes depuis web_engine_3D (réf : branche, étiquette ou commit ;
#                                        main par défaut)
#   outils/maj-graphismes.sh --verifier  vérifie que le dossier est identique à lib/ du commit noté dans VERSION.json (CI)
# Modèle : web_engine_3D/outils/jeu/maj-graphismes.sh (seule la ligne DEST change d'un jeu à l'autre).
set -euo pipefail
cd "$(dirname "$0")/.."
DEST=web/graphismes
DEPOT=https://github.com/pilou33620/web_engine_3D.git
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
git clone -q "$DEPOT" "$TMP/web_engine_3D"
if [ "${1:-}" = "--verifier" ]; then
  COMMIT=$(python3 -c "import json; print(json.load(open('$DEST/VERSION.json'))['commit'])")
  git -C "$TMP/web_engine_3D" checkout -q "$COMMIT"
  if diff -r --exclude=VERSION.json "$TMP/web_engine_3D/lib" "$DEST"; then echo "$DEST/ est la bibliothèque de web_engine_3D ($COMMIT)"
  else echo "$DEST/ diffère de web_engine_3D ($COMMIT) : modifiez les graphismes dans web_engine_3D, puis lancez outils/maj-graphismes.sh" >&2; exit 1; fi
else
  git -C "$TMP/web_engine_3D" checkout -q "${1:-main}"
  [ -d "$TMP/web_engine_3D/lib" ] || { echo "web_engine_3D (${1:-main}) n'a pas de lib/ : $DEST/ n'est pas touché" >&2; exit 1; }
  rm -rf "$DEST"; cp -r "$TMP/web_engine_3D/lib" "$DEST"
  printf '{\n  "version": "%s",\n  "commit": "%s",\n  "depot": "%s"\n}\n' "$(cat "$DEST/VERSION")" "$(git -C "$TMP/web_engine_3D" rev-parse HEAD)" "${DEPOT%.git}" > "$DEST/VERSION.json"
  # rien de neuf dans la bibliothèque (seul le commit change) : on garde ce qui est en place
  if git ls-files --error-unmatch "$DEST/VERSION.json" >/dev/null 2>&1 && [ -z "$(git status --porcelain -- "$DEST" | grep -v " $DEST/VERSION\.json\$")" ]; then
    git checkout -q -- "$DEST/VERSION.json"; echo "la bibliothèque n'a pas changé : rien à mettre à jour"
  fi
fi
