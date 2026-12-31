import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import Play from 'lucide-react-native/icons/play';
import Check from 'lucide-react-native/icons/check';
import ChartColumn from 'lucide-react-native/icons/chart-column';
import { Button, Copy, Heading, useTransitionFocus } from './ui';
import { colors, radius, size, space, type } from './theme';

const steps = [
  {
    icon: ClipboardList,
    title: 'Monte sua primeira ficha',
    body: 'Em Minhas fichas, toque em Criar ficha. Use Adicionar exercício para buscar na biblioteca, configure séries, repetições e descanso e toque em Salvar ficha. Se quiser agrupar fichas, cadastre um objetivo.',
  },
  {
    icon: Play,
    title: 'Inicie ou retome um treino',
    body: 'Na ficha, toque em Iniciar treino. Se sair antes de terminar, use Retomar treino em Minhas fichas. A sessão fica salva no aparelho e pode ser retomada sem internet.',
  },
  {
    icon: Check,
    title: 'Registre suas séries',
    body: 'Ajuste a carga e as repetições na tela do exercício. Se os valores já estiverem certos, basta tocar em Concluir série. O cronômetro acompanha o descanso configurado.',
  },
  {
    icon: ChartColumn,
    title: 'Acompanhe sua evolução',
    body: 'Toque em Finalizar treino para ver o resumo. Use Histórico para rever sessões e Evolução para consultar gráficos e recordes por exercício.',
  },
] as const;

export function Onboarding({ busy, review, onClose }: { busy: boolean; review: boolean; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const { icon: Icon, title, body } = steps[page];
  const last = page === steps.length - 1;
  useTransitionFocus(() => heading.current, [page]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) {
        if (page > 0) setPage(page - 1);
        else onClose();
      }
      return true;
    });
    return () => subscription.remove();
  }, [busy, onClose, page]);

  return <ScrollView key={page} style={styles.screen} contentContainerStyle={styles.content}>
    <View style={styles.guide}>
      <Copy style={styles.step}>Guia do Anilhô · {page + 1} de {steps.length}</Copy>
      <View style={styles.icon}>
        <Icon size={28} color={colors.blueLight} accessible={false} />
      </View>
      <Heading ref={heading} style={type.h1}>{title}</Heading>
      <Copy style={styles.body}>{body}</Copy>
      <View style={styles.actions}>
        <Button primary disabled={busy} busy={busy} label={last ? 'Concluir tutorial' : 'Próximo'}
          onPress={last ? onClose : () => setPage(page + 1)} />
        {page > 0 && <Button variant="outline" disabled={busy} label="Etapa anterior" onPress={() => setPage(page - 1)} />}
        <Button variant="ghost" disabled={busy} label={review ? 'Fechar tutorial' : 'Pular tutorial'} onPress={onClose} />
      </View>
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: space.section },
  guide: { alignSelf: 'center', width: '100%', maxWidth: size.content, gap: space.lg },
  step: { ...type.label, color: colors.blueLight },
  icon: {
    width: size.training, height: size.training, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.blueSubtle, borderRadius: radius.card, marginTop: space.sm,
  },
  body: { ...type.body, color: colors.text },
  actions: { gap: space.sm, marginTop: space.lg },
});
