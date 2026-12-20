import { useState } from 'react';
import { Languages, Square, Volume2 } from 'lucide-react';
import { Button } from 'src/components/ui/button';
import { useAuth, useMedicalRecords } from 'src/context/pakhealth/hooks';
import { explainInRomanUrdu } from 'src/services/pakhealth/mockExplainerService';
import { isBackendMode } from 'src/config/env';
import type { ExplainContext, ExplainTopic } from 'src/types/pakhealth';
import { speakText, stopSpeaking } from 'src/utils/pakhealth/speech';

export function ExplainButton({
  topic,
  context,
  label = 'Explain in Roman Urdu',
}: {
  topic: ExplainTopic;
  context?: ExplainContext;
  label?: string;
}) {
  const { settings, session } = useAuth();
  const { explainWithAssistant } = useMedicalRecords();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [speaking, setSpeaking] = useState(false);

  async function generate() {
    setLoading(true);
    setError('');
    try {
      if (isBackendMode()) {
        if (session?.role !== 'patient') {
          throw new Error('The backend assistant is limited to the signed-in patient.');
        }
        const result = await explainWithAssistant(
          `Explain this in Roman Urdu using only the supplied records. Topic: ${topic}. Context: ${JSON.stringify(context ?? {})}. Do not invent medical facts.`,
        );
        if (!result.ok) throw new Error(result.message);
        setText(result.data);
        return;
      }
      const line = await explainInRomanUrdu(topic, context);
      setText(line);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The explanation could not be prepared.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" onClick={generate} disabled={loading}>
        <Languages />
        {loading ? 'Preparing explanation…' : label}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {text && (
        <div className="rounded-lg border bg-accent/50 p-3 text-sm leading-relaxed">
          <p>{text}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {isBackendMode()
              ? 'Assistant response for a synthetic-record demonstration. It is not medical advice.'
              : 'Simulated Roman Urdu from a predefined template. It is not a translation model and not medical advice.'}
          </p>
          {settings.audioReadout && (
            <div className="mt-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (speaking) {
                    stopSpeaking();
                    setSpeaking(false);
                    return;
                  }
                  const started = speakText(text);
                  setSpeaking(started);
                  if (!started) setError('This browser did not start audio readout.');
                }}
              >
                {speaking ? <Square /> : <Volume2 />}
                {speaking ? 'Stop readout' : 'Play readout'}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
