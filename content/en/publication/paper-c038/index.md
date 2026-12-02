---
title: "AlayaDB: The data foundation for efficient and effective long-context LLM inference"
authors:
  - "Yangshen Deng"
  - "Zhengxin You"
  - "Long Xiang"
  - "Qilong Li"
  - "Peiqi Yuan"
  - "Zhaoyang Hong"
  - "Yitao Zheng"
  - "Wanting Li"
  - "Runzhong Li"
  - "Haotian Liu"
  - "Kyriakos Mouratidis"
  - "Man Lung Yiu"
  - "Huan Li"
  - "Qiaomu Shen"
  - "Rui Mao"
  - "Bo Tang"
author_links:
  - name: "Huan Li"
    url: "/authors/huan-li/home/"
date: "2025-01-01"
publishDate: "2025-01-01"
publication_types:
  - "paper-conference"
publication: "2025 ACM SIGMOD International Conference on Management of Data (SIGMOD)"
venue: "2025 ACM SIGMOD International Conference on Management of Data (SIGMOD)"
publication_kind: "conference"
slug: "paper-c038"
design:
  css_class: single-language-section
venue_rankings:
  - "CCF-A"
  - "CORE-A*"
abstract: "AlayaDB is a cutting-edge vector database system natively architected for efficient and effective long-context inference for Large Language Models (LLMs) at AlayaDB AI. Specifically, it decouples the KV cache and attention computation from the LLM inference systems, and encapsulates them into a novel vector database system. For the Model as a Service providers (MaaS), AlayaDB consumes fewer hardware resources and offers higher generation quality for various workloads with different kinds of Service Level Objectives (SLOs), when comparing with the existing alternative solutions (e.g., KV cache disaggregation, retrieval-based sparse attention). The crux of AlayaDB is that it abstracts the attention computation and cache management for LLM inference into a query processing procedure, and optimizes the performance via a native query optimizer. In this work, we demonstrate the effectiveness of AlayaDB via (i) three use cases from our industry partners, and (ii) extensive experimental results on LLM inference benchmarks."
keywords:
  - "alayadb"
  - "data"
  - "foundation"
  - "efficient"
  - "effective"
  - "long"
  - "context"
  - "llm"
  - "foundation (evidence)"
  - "inference"
doi: "10.1145/3722212.3724428"
links:
  - name: "DBLP"
    url: "https://dblp.org/rec/conf/sigmod/DengYXLYHZLLLMY25"
  - name: "arXiv"
    url: "https://arxiv.org/abs/2504.10326"
---
