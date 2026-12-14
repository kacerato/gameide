"""Gera a arte, os mapas e o áudio originais. Dependências de geração: Pillow e NumPy."""
import sys
sys.dont_write_bytecode=True
import oficina, cidade, elenco, som
oficina.font()
oficina.logo()
cidade.make()
elenco.make()
som.make()
