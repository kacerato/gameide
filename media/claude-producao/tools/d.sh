#!/bin/sh
# uso: ./d.sh 'código js'
curl -s -X POST --data-binary "$1" http://localhost:7194/
