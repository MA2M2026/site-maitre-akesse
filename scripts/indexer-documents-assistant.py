"""Extrait le texte des PDF publics de l’assistant. Requiert pdftotext (Poppler)."""
import argparse
import json
import subprocess
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
DESTINATION = RACINE / 'api' / '_assistant-documents.json'

# La fiche des frais Academy est remise à la fin de la candidature.
DOCUMENTS_PUBLICS = {
    '/academie': 'MA2M-Academy-Documentation.pdf',
    '/cours-talons': 'MA2M-Atelier-Talons-Documentation.pdf',
    '/candidature': 'MA2M-Casting-Documentation.pdf',
    '/integrer-agence': 'MA2M-Integrer-Agence-Documentation.pdf',
    '/representation': 'MA2M-Representation-Documentation.pdf',
    '/services': 'MA2M-Plaquette-entreprises.pdf',
}


def indexer():
    documents = {}
    for page, nom in DOCUMENTS_PUBLICS.items():
        chemin = f'/assets/documents/{nom}'
        texte = subprocess.check_output(
            ['pdftotext', '-enc', 'UTF-8', str(RACINE / chemin.lstrip('/')), '-'],
            encoding='utf-8',
        ).strip()
        if not texte:
            raise ValueError(f'PDF sans texte exploitable : {chemin}')
        documents[page] = {'chemin': chemin, 'texte': texte}
    return json.dumps(documents, ensure_ascii=False, indent=2) + '\n'


if __name__ == '__main__':
    options = argparse.ArgumentParser()
    options.add_argument('--verifier', action='store_true')
    index = indexer()
    if options.parse_args().verifier:
        if DESTINATION.read_text(encoding='utf-8') != index:
            raise SystemExit('Index PDF à régénérer : python3 scripts/indexer-documents-assistant.py')
        print('Index des PDF publics à jour.')
    else:
        DESTINATION.write_text(index, encoding='utf-8')
