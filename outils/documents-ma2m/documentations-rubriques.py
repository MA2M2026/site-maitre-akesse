# Documentations PDF des rubriques Représentation, Casting et Intégrer l'agence (29/11/2026, propriétaire : « les mêmes
# PDF à télécharger », chacun explique TOUT) : écrites ici à partir d'un même modèle (couverture « MA2M » identique à la
# page du site, présentation, étapes, critères, questions, contact), avec la charte commune charte-documents.css.
# Fabrique les pages HTML (outils/documentation-<nom>/documentation.html), leurs codes QR, puis les PDF :
#   python3 outils/documents-ma2m/documentations-rubriques.py && for n in representation casting integrer-agence; do
#     node outils/documents-ma2m/faire-pdf.js outils/documentation-$n/documentation.html assets/documents/<PDF>; done
import os, qrcode
from qrcode.image.pil import PilImage
RACINE = os.path.join(os.path.dirname(__file__), '..', '..')
SITE = 'https://www.maitreakessemodelmanagement.com'
WHATSAPP = 'https://wa.me/2250545656687'
P = '../documents-ma2m/photos-book/'

def qr(lien, chemin):
    q = qrcode.QRCode(border=1, box_size=10); q.add_data(lien); q.make(fit=True)
    q.make_image(image_factory=PilImage, fill_color='#7C2128', back_color='white').save(chemin)

def page_couv(d):
    k = {'representation': '0.20', 'casting': '0.18', 'integrer': '0.27'}[d['photo']]
    return f'''<section class="page couv-ma2m" style="--lettres-k: {k}; --cadrage: 50% 0; --masque: url(../../assets/parcours/{d['photo']}-masque.webp)">
  <div class="photo">
    <img src="../../assets/parcours/{d['photo']}-photo.webp" alt="">
    <p class="lettres" aria-hidden="true">MA2M</p>
  </div>
  <div class="bas"><h1><small>Maître Akesse Model Management</small>{d['titre']}</h1></div>
</section>'''

def page_presentation(d, n):
    raisons = ''.join(f'<div><b>{r}</b><div><h3>{t}</h3><p>{x}</p></div></div>' for r, (t, x) in zip(['I', 'II', 'III'], d['raisons']))
    return f'''<section class="page p-atelier">
  <div class="photo"><img src="{P}{d['photo2']}.jpg" alt=""></div>
  <div class="contenu">
    <p class="eyebrow">{d['eyebrow']}</p>
    <h2>{d['h2']}</h2>
    <p class="chapo">{d['chapo']}</p>
    <div class="raisons">{raisons}</div>
    <div class="precision"><b>{d['precision'][0]}</b><p>{d['precision'][1]}</p></div>
  </div>
  <div class="pied"><span>{d['court']}</span><span>{n}</span></div>
</section>'''

def page_etapes(d, n):
    etapes = ''.join(f'<div><b>{k + 1}</b><h3>{t}</h3><p>{x}</p></div>' for k, (t, x) in enumerate(d['etapes']))
    blocs = ''.join(f'<div class="precision"><b>{t}</b><p>{x}</p></div>' for t, x in d['apres'])
    return f'''<section class="page">
  <div class="contenu">
    <p class="eyebrow">{d['etapes_eyebrow']}</p>
    <h2>{d['etapes_h2']}</h2>
    <div class="etapes">{etapes}</div>
    <p class="soustitre" style="margin-top:12mm">{d['apres_titre']}</p>
    {blocs}
  </div>
  <div class="gains"><div class="photo basse" style="height:62mm"><img style="object-position:50% 20%" src="{P}{d['photo3']}.jpg" alt=""></div></div>
  <div class="pied"><span>{d['court']}</span><span>{n}</span></div>
</section>'''

def page_criteres(d, n):
    inclus = ''.join(f'<div><small>{a}</small>{b}</div>' for a, b in d['criteres'])
    liste = ''.join(f'<li>{x}</li>' for x in d['liste'])
    return f'''<section class="page">
  <div class="contenu">
    <p class="eyebrow">Nos critères</p>
    <h2>Qui peut <em>postuler ?</em></h2>
    <div class="inclus">{inclus}</div>
    <p class="note-petite" style="margin-top:4mm">{d['note_criteres']}</p>
    <p class="soustitre" style="margin-top:12mm">{d['liste_titre']}</p>
    <div class="formules" style="grid-template-columns:1fr"><div class="formule"><ul>{liste}</ul></div></div>
  </div>
  <div class="gains"><div class="photo basse" style="height:62mm"><img style="object-position:50% 8%" src="{P}{d['photo4']}.jpg" alt=""></div></div>
  <div class="pied"><span>{d['court']}</span><span>{n}</span></div>
</section>'''

def page_faq(d, n):
    faq = ''.join(f'<div><h3>{q}</h3><p>{r}</p></div>' for q, r in d['faq'])
    return f'''<section class="page">
  <div class="contenu">
    <p class="eyebrow">Questions fréquentes</p>
    <h2>Vos questions, <em>nos réponses.</em></h2>
    <div class="faq">{faq}</div>
  </div>
  <div class="pied"><span>Questions</span><span>{n}</span></div>
</section>'''

def page_contact(d, n):
    qualites = ''.join(f'<span>{x}</span>' for x in d['qualites'])
    return f'''<section class="page p-contact rouge">
  <div class="photo"><img src="{P}{d['photo5']}.jpg" alt=""></div>
  <div class="contenu">
    <p class="eyebrow">Contact</p>
    <h2>{d['contact_h2']}</h2>
    <div class="qualites">{qualites}</div>
    <div class="coordonnees">
      <div><b>Téléphone</b><span>+225 27 22 23 11 76</span></div>
      <div><b>Mobile</b><span class="ma2m-mobiles">+225 05 45 65 66 87 / 01 41 98 13 86</span></div>
      <div><b>E-mail</b><span>infos.ma2m@gmail.com</span></div>
      <div><b>Site</b><span>maitreakessemodelmanagement.com</span></div>
    </div>
    <div class="qrs">
      <div><img src="qr-page.png" alt=""><span>{d['qr_texte']}</span></div>
      <div><img src="qr-whatsapp.png" alt=""><span>Écrire sur<br>WhatsApp</span></div>
    </div>
  </div>
  <div class="pied"><span>Abidjan · Côte d’Ivoire</span><span>{n}</span></div>
</section>'''

DOCS = {
 'representation': dict(
  page='/representation', photo='representation', photo2='rosemonde-pp', photo3='tossou-pp', photo4='ndri-cv', photo5='roxaneo-cv',
  titre='Agence de<br>représentation', court='Agence de représentation', eyebrow='La représentation',
  h2='Confiez-nous <em>votre carrière.</em>',
  chapo='Vous êtes déjà mannequin ? Que vous soyez mannequin de l’agence ou de l’extérieur, Maître Akesse Model Management peut gérer votre carrière : présentation aux clients et aux marques, castings, missions. Postuler est totalement gratuit.',
  raisons=[('Simple représentation · Talent Network', 'Vous restez indépendante : l’agence présente votre profil à ses clients dans The Book, transmet les demandes et facilite la mise en relation.'),
           ('Contrat non exclusif de 2 ans', 'Vous pouvez travailler avec d’autres agences. Aucun frais, aucune formation demandée.'),
           ('Mannequin de l’agence · Agency Roster', 'En exclusivité, avec un vrai suivi de carrière : l’entrée passe par MA2M Academy.')],
  precision=('Être dans The Book ne garantit pas de missions', 'L’agence présente votre profil ; les clients choisissent. Le nombre de missions dépend de leurs demandes.'),
  etapes_eyebrow='Simple représentation', etapes_h2='Postuler, <em>en quatre étapes.</em>',
  etapes=[('Votre candidature', 'Sur le site : informations, mensurations, expérience, photos récentes, liens vers votre travail, courte vidéo.'),
          ('L’étude du dossier', 'Par l’agence, à distance. Nous vous répondons sur WhatsApp ou par e-mail.'),
          ('Le contrat', 'Contrat de représentation non exclusif de 2 ans, signé directement sur le site.'),
          ('The Book', 'Votre profil est présenté aux clients de l’agence.')],
  apres_titre='Devenir mannequin de l’agence',
  apres=[('L’entrée passe par MA2M Academy', 'Pour intégrer l’équipe de l’agence, vous êtes formée aux techniques du mannequinat et aux normes de la maison : 18 mois si vous débutez, 9 mois de recyclage si vous êtes déjà mannequin. L’agence vous représente dès la signature.'),
         ('L’entrée à l’agence est gratuite', 'Seule la formation de MA2M Academy est payante ; le contrat de représentation, lui, est toujours gratuit.')],
  criteres=[('Femmes', '1,75 m minimum'), ('Hommes', '1,85 m minimum'), ('Expérience', '2 ans au moins'), ('Âge', '18 ans ou plus, ou accord d’un parent')],
  note_criteres='Pour une personne de moins de 18 ans, le parent ou le tuteur confirme lui-même la candidature, avec son lien personnel.',
  liste_titre='Ce qu’il faut préparer',
  liste=['Vos mensurations (taille, poitrine, tour de taille, bassin, pointure).', '4 photos récentes : portrait, en pied, sans maquillage, une au choix.', 'Une vidéo de présentation de 3 minutes au plus, seule, face à la caméra.', 'Si vous en avez : un lien vers votre travail (Instagram, book, agence précédente).'],
  faq=[('La représentation est-elle payante ?', 'Non. Postuler et signer le contrat de représentation sont gratuits.'),
       ('Puis-je travailler avec d’autres agences ?', 'Oui, en simple représentation (Talent Network) : le contrat n’est pas exclusif.'),
       ('Combien de temps dure le contrat ?', '2 ans. Il se signe directement sur le site.'),
       ('Je débute : puis-je être représentée ?', 'La simple représentation demande 2 ans d’expérience. Si vous débutez, MA2M Academy vous forme au métier.'),
       ('Comment devenir mannequin de l’agence ?', 'En passant par MA2M Academy (9 mois de recyclage si vous êtes déjà mannequin) ; l’agence vous évalue et vous représente.')],
  contact_h2='Confiez-nous<br><em>votre carrière.</em>', qualites=['Castings', 'Clients', 'Marques', 'Missions'], qr_texte='Postuler<br>en ligne',
  pdf='MA2M-Representation-Documentation.pdf'),
 'casting': dict(
  page='/candidature', photo='casting', photo2='sensuella-pp', photo3='traore-pp', photo4='mida-cv', photo5='alicia-cv',
  titre='Postuler<br>à un casting', court='Postuler à un casting', eyebrow='Les castings',
  h2='Défilés, shootings, <em>publicités.</em>',
  chapo='Maître Akesse Model Management recrute pour ses clients : défilés de créateurs, shootings, campagnes publicitaires, événements de marque. Chaque casting ouvert est annoncé sur le site.',
  raisons=[('Quelques minutes', 'Choisissez le casting, puis envoyez vos informations, vos photos et une courte vidéo.'),
           ('L’agence vous répond', 'Si votre profil est retenu, nous vous écrivons sur WhatsApp ou par e-mail avec la date et le dress code du casting en présentiel.'),
           ('Gratuit', 'Postuler à un casting ne coûte rien.')],
  precision=('Proposer son profil ne garantit pas une sélection', 'Le client choisit les profils qui correspondent à son projet.'),
  etapes_eyebrow='Le déroulement', etapes_h2='Du formulaire <em>au casting.</em>',
  etapes=[('Le casting', 'Sur le site, touchez le casting qui vous intéresse (ou « Mon casting n’est pas dans la liste »).'),
          ('Votre candidature', 'Vos informations, vos mensurations, 4 photos et une vidéo de présentation.'),
          ('La réponse', 'Si vous êtes retenue : la date, le lieu et le dress code, sur WhatsApp ou par e-mail.'),
          ('Le casting en présentiel', 'Venez à l’heure, dans la tenue demandée, avec le sourire.')],
  apres_titre='Nos conseils',
  apres=[('Des photos claires et récentes', 'Portrait, en pied, sans maquillage, et une photo de votre choix : sur fond uni, bien éclairées, sans filtre.'),
         ('Une vidéo simple', 'Seule, face à la caméra, dans un endroit calme : dites votre nom, votre âge, votre taille et votre commune, puis faites quelques pas. Pas de vidéo TikTok, de danse ni de musique.')],
  criteres=[('Femmes', '1,75 m minimum'), ('Hommes', '1,85 m minimum'), ('Âge', 'À partir de 14 ans'), ('14 – 17 ans', 'Avec l’accord d’un parent')],
  note_criteres='Certains castings ont leurs propres critères : ils sont indiqués sur la carte du casting.',
  liste_titre='Ce qu’il faut préparer',
  liste=['Vos mensurations (taille, poitrine, tour de taille, bassin, pointure).', '4 photos : portrait, en pied, sans maquillage, une au choix.', 'Une vidéo de présentation de 3 minutes au plus.', 'Pour une mineure : les coordonnées d’un parent ou tuteur.'],
  faq=[('Postuler est-il payant ?', 'Non, jamais.'),
       ('Aucun casting n’est ouvert : que faire ?', 'Revenez bientôt : les castings sont annoncés sur le site et sur nos réseaux.'),
       ('Mon casting n’est pas dans la liste.', 'Touchez « Mon casting n’est pas dans la liste » et écrivez son nom.'),
       ('Quand aurai-je une réponse ?', 'Seuls les profils retenus sont recontactés, avec la date et le dress code.'),
       ('Je veux être représentée durablement.', 'Découvrez l’Agence de représentation et MA2M Academy dans « Intégrer l’agence ».')],
  contact_h2='Votre talent,<br><em>mis en lumière.</em>', qualites=['Défilés', 'Shootings', 'Publicités', 'Événements'], qr_texte='Postuler<br>en ligne',
  pdf='MA2M-Casting-Documentation.pdf'),
 'integrer-agence': dict(
  page='/integrer-agence', photo='integrer', photo2='divine-cv', photo3='rosemonde-cv', photo4='diarra-pp', photo5='ori-pp',
  titre='Intégrer<br>l’agence', court='Intégrer l’agence', eyebrow='Deux chemins',
  h2='Rejoindre <em>Maître Akesse.</em>',
  chapo='Deux départements, deux chemins : apprendre le métier avec MA2M Academy, ou confier votre carrière à l’Agence de représentation. L’entrée à l’agence est gratuite.',
  raisons=[('MA2M Academy', 'La formation : 18 mois si vous débutez, 9 mois de recyclage si vous êtes déjà mannequin, chaque dimanche de 15 h à 18 h.'),
           ('Agence de représentation', 'La gestion de carrière : simple représentation (Talent Network) ou mannequin de l’agence (Agency Roster).'),
           ('Gratuit', 'Aucun frais pour déposer une candidature ni pour signer un contrat de représentation. Seule la formation est payante.')],
  precision=('Une formation n’est pas une entrée à l’agence', 'La formation de MA2M Academy ne comprend aucune représentation ; l’entrée dans l’équipe de l’agence se décide séparément, gratuitement.'),
  etapes_eyebrow='Quel chemin choisir ?', etapes_h2='Selon <em>votre parcours.</em>',
  etapes=[('Je débute', 'MA2M Academy, formation initiale de 18 mois.'),
          ('Je veux me perfectionner', 'MA2M Academy : je me forme aux standards de la maison.'),
          ('Je suis déjà mannequin', 'L’Agence de représentation : simple représentation, gratuite.'),
          ('Je veux être de l’agence', 'MA2M Academy (recyclage de 9 mois), puis l’agence me représente.')],
  apres_titre='Comment postuler',
  apres=[('Sur le site', 'Ouvrez la page de votre chemin (MA2M Academy ou Agence de représentation), puis remplissez le formulaire : une question par écran, avec vos photos et une courte vidéo.'),
         ('La réponse', 'L’agence étudie votre dossier et vous recontacte sur WhatsApp ou par e-mail.')],
  criteres=[('Femmes', '1,75 m minimum'), ('Hommes', '1,85 m minimum'), ('Âge', 'À partir de 14 ans'), ('14 – 17 ans', 'Avec l’accord d’un parent')],
  note_criteres='La simple représentation demande en plus 2 ans d’expérience.',
  liste_titre='Ce qu’il faut préparer',
  liste=['Vos mensurations.', '3 ou 4 photos : portrait, en pied, (sans maquillage), une au choix.', 'Une vidéo de présentation de 3 minutes au plus.', 'Pour une mineure : les coordonnées d’un parent ou tuteur.'],
  faq=[('L’entrée à l’agence est-elle payante ?', 'Non. Seule la formation de MA2M Academy est payante ; ce qui est payé reste votre acquis.'),
       ('La formation me fait-elle entrer à l’agence ?', 'Non, pas automatiquement : l’agence vous évalue pendant et à la fin de la formation.'),
       ('Je suis déjà mannequin ailleurs.', 'La simple représentation est non exclusive : vous pouvez garder vos autres agences.'),
       ('Je veux seulement apprendre à marcher en talons.', 'L’Atelier Talons & Élégance de MA2M Academy est ouvert à toutes.')],
  contact_h2='Votre parcours<br><em>commence ici.</em>', qualites=['Formation', 'Représentation', 'Carrière'], qr_texte='Intégrer<br>l’agence',
  pdf='MA2M-Integrer-Agence-Documentation.pdf'),
}

for nom, d in DOCS.items():
    dossier = os.path.join(RACINE, 'outils', 'documentation-' + nom); os.makedirs(dossier, exist_ok=True)
    qr(SITE + d['page'], os.path.join(dossier, 'qr-page.png')); qr(WHATSAPP, os.path.join(dossier, 'qr-whatsapp.png'))
    pages = [page_couv(d), page_presentation(d, 2), page_etapes(d, 3), page_criteres(d, 4), page_faq(d, 5), page_contact(d, 6)]
    html = f'''<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8">
<!-- Documentation « {d['court']} » : fabriquée par outils/documents-ma2m/documentations-rubriques.py (ne pas modifier à la
     main : modifier le script). Charte commune ../documents-ma2m/charte-documents.css ; photos : mannequins ADULTES du Book. -->
<title>Documentation {d['court']}</title>
<link rel="stylesheet" href="../documents-ma2m/charte-documents.css">
</head>
<body>
''' + '\n\n'.join(pages) + '\n</body></html>\n'
    open(os.path.join(dossier, 'documentation.html'), 'w').write(html)
    print(nom, '→', d['pdf'])
