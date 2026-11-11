<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Email;
use Symfony\Component\Routing\Attribute\Route;

class ContactController extends AbstractController
{
    private const RECIPIENTS = [
        'damourdimitri@hotmail.com',
        'mayalabdel@gmail.com',
    ];

    #[Route('/api/contact', name: 'api_contact', methods: ['POST', 'OPTIONS'])]
    public function send(Request $request, MailerInterface $mailer): JsonResponse
    {
        // Preflight CORS (géré par nelmio mais sécurité supplémentaire)
        if ($request->isMethod('OPTIONS')) {
            return new JsonResponse(null, 204);
        }

        // Honeypot anti-spam
        if ($request->request->get('company', '') !== '') {
            return new JsonResponse(['ok' => true]);
        }

        $nom      = trim($request->request->get('nom', ''));
        $prenom   = trim($request->request->get('prenom', ''));
        $email    = trim($request->request->get('email', ''));
        $profil   = trim($request->request->get('profil', ''));
        $contexte = trim($request->request->get('contexte', ''));
        $message  = trim($request->request->get('message', ''));

        // Validation minimale
        if (!$nom || !$prenom || !$email || !$message) {
            return new JsonResponse(
                ['ok' => false, 'error' => 'Champs obligatoires manquants.'],
                400
            );
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return new JsonResponse(
                ['ok' => false, 'error' => 'Adresse email invalide.'],
                400
            );
        }

        $subject = sprintf(
            '[Maya l\'abdel® — Correspondance Privée] %s %s',
            $prenom,
            $nom
        );

        $body = <<<TEXT
        Nouvelle correspondance privée reçue via mayalabdel.com

        — Expéditeur ———————————————————————————
        Nom       : {$nom}
        Prénom    : {$prenom}
        Email     : {$email}
        Profil    : {$profil}
        Contexte  : {$contexte}

        — Message ———————————————————————————————
        {$message}

        —————————————————————————————————————————
        Envoyé depuis le formulaire Correspondance Privée.
        TEXT;

        $htmlBody = nl2br(htmlspecialchars($body, ENT_QUOTES, 'UTF-8'));

        try {
            foreach (self::RECIPIENTS as $recipient) {
                $mail = (new Email())
                    ->from('contact@mayalabdel.com')
                    ->to($recipient)
                    ->replyTo($email)
                    ->subject($subject)
                    ->text($body)
                    ->html("<pre style=\"font-family:Georgia,serif;font-size:15px;color:#111\">{$htmlBody}</pre>");

                $mailer->send($mail);
            }

            return new JsonResponse(['ok' => true]);
        } catch (\Throwable $e) {
            return new JsonResponse(
                ['ok' => false, 'error' => 'Erreur lors de l\'envoi. Veuillez réessayer.'],
                500
            );
        }
    }
}
